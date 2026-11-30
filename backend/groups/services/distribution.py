
from decimal import Decimal

from django.db import transaction

from groups.models import (
    Operation,
    OperationType,
    OperationStatus,
    Account,
    GroupMembership,
    GroupRole,
    GroupDistribution,
    GroupDistributionShare,
    DistributionStatus,
    DistributionBeneficiaryRole,
    DistributionStatus,
)

from django.db import transaction

from groups.models import (
    ValidationGroup,
    OperationValidation,
    ValidationStatus,
)
from django.db import transaction

from groups.models import (
    ValidationGroup,
    OperationValidation,
    ValidationStatus,
)

from groups.utils import generate_reference
from notifications.constants import OperationEvent
from notifications.services.operation_notifications import notify_operation_status

from decimal import Decimal

from django.db import transaction
from django.utils import timezone

import uuid

@transaction.atomic
def prepare_group_distribution(operation: Operation):
    """
    Prépare la distribution équitable du solde du groupe
    entre l'initiateur et les validateurs actifs.

    Retourne :
    - None si le solde est nul.
    - La distribution créée si le solde est positif.
    """

    # 1. Vérifier le type d'opération
    if operation.operation_type != OperationType.DISTRIBUTION:
        return None

    # 2. Verrouiller l'opération
    operation = Operation.objects.select_for_update().select_related(
        "group"
    ).get(pk=operation.pk)

    group = operation.group

    # 3. Éviter de créer deux distributions pour la même opération
    existing_distribution = GroupDistribution.objects.filter(
        operation=operation
    ).first()

    if operation.status != OperationStatus.PENDING:
        raise ValueError("Cette opération n'est plus en attente.")

    if existing_distribution:
        return existing_distribution

    # 4. Récupérer et verrouiller le compte du groupe
    try:
        group_account = Account.objects.select_for_update().get(
            owner_type="GROUP",
            owner_group=group,
            is_active=True
        )
    except Account.DoesNotExist:
        raise ValueError("Le compte financier du groupe est introuvable.")

    total_amount = group_account.balance

    if not group.is_active or group.deleted_at is not None:
        raise ValueError("Impossible de distribuer le solde d'un groupe archivé.")

    # 5. Aucun partage nécessaire si le solde est nul
    if total_amount <= Decimal("0.00"):
        return None

    # 6. Récupérer les validateurs actifs
    validators = GroupMembership.objects.filter(
        group=group,
        role=GroupRole.VALIDATOR,
        left_at__isnull=True,
        is_active=True
    ).order_by("phone_number")

    # 7. Construire la liste des bénéficiaires
    beneficiaries = [
        {
            "phone_number": group.initiator_phone_number,
            "role": DistributionBeneficiaryRole.INITIATOR
        }
    ]

    for validator in validators:
        if validator.phone_number != group.initiator_phone_number:
            beneficiaries.append({
                "phone_number": validator.phone_number,
                "role": DistributionBeneficiaryRole.VALIDATOR
            })

    if not beneficiaries:
        raise ValueError("Aucun bénéficiaire disponible.")

    # 8. Convertir le montant en centimes pour éviter
    # les erreurs de répartition des nombres décimaux
    total_cents = int(total_amount * 100)

    beneficiaries_count = len(beneficiaries)

    base_cents, remainder = divmod(
        total_cents,
        beneficiaries_count
    )

    # 9. Créer la distribution
    distribution = GroupDistribution.objects.create(
        operation=operation,
        source_account=group_account,
        total_amount=total_amount,
        beneficiaries_count=beneficiaries_count,
        status=DistributionStatus.PENDING
    )

    # 10. Créer les parts individuelles
    shares = []

    for index, beneficiary in enumerate(beneficiaries):

        # Les premiers bénéficiaires reçoivent un centime
        # supplémentaire lorsque le partage n'est pas exact.
        share_cents = base_cents

        if index < remainder:
            share_cents += 1

        share_amount = (
            Decimal(share_cents) / Decimal("100")
        )

        shares.append(
            GroupDistributionShare(
                distribution=distribution,
                beneficiary_phone_number=beneficiary["phone_number"],
                beneficiary_role=beneficiary["role"],
                amount=share_amount
            )
        )

    GroupDistributionShare.objects.bulk_create(shares)

    return distribution

def request_group_distribution(
    *,
    group: ValidationGroup,
    initiator_phone: str
):
    """
    Demande la distribution du solde du groupe.

    Prépare les parts et crée les validations destinées
    aux validateurs. Aucun transfert d'argent n'est effectué ici.
    """
    from groups.services.operation_service import calculate_operation_expiration

    try:
        with transaction.atomic():

            # 1. Verrouiller le groupe
            group = ValidationGroup.objects.select_for_update().get(
                pk=group.pk
            )

            # 2. Vérifier l'initiateur
            if group.initiator_phone_number != initiator_phone:
                raise ValueError(
                    "Seul l'initiateur peut demander la distribution."
                )

            # 3. Vérifier que le groupe est actif
            if not group.is_active or group.deleted_at is not None:
                raise ValueError(
                    "Impossible de distribuer le solde d'un groupe archivé."
                )

            # 4. Vérifier qu'aucune opération n'est en cours
            pending_exists = Operation.objects.filter(
                group=group,
                status__in=[
                    OperationStatus.PENDING,
                    OperationStatus.APPROVED,
                ]
            ).exists()

            if pending_exists:
                raise ValueError(
                    "Une autre opération est déjà en cours sur ce groupe."
                )

            # 5. Verrouiller le compte financier
            try:
                group_account = Account.objects.select_for_update().get(
                    owner_type="GROUP",
                    owner_group=group,
                    is_active=True
                )
            except Account.DoesNotExist:
                raise ValueError(
                    "Le compte financier du groupe est introuvable."
                )

            # 6. Vérifier le solde
            if group_account.balance <= Decimal("0.00"):
                raise ValueError(
                    "Le solde du groupe est nul. "
                    "Aucune distribution n'est nécessaire."
                )

            # 7. Récupérer les validateurs actifs
            validators = list(
                GroupMembership.objects.filter(
                    group=group,
                    role=GroupRole.VALIDATOR,
                    left_at__isnull=True,
                    is_active=True
                )
                .exclude(phone_number=initiator_phone)
                .order_by("phone_number")
            )

            # 8. Vérifier que le quorum peut être atteint
            if len(validators) < group.quorum:
                raise ValueError(
                    "Le nombre de validateurs actifs est insuffisant "
                    "pour atteindre le quorum."
                )

            # 9. Créer l'opération de distribution
            operation = Operation.objects.create(
                group=group,
                operation_type=OperationType.DISTRIBUTION,
                initiator_phone_number=initiator_phone,
                payload={
                    "amount": str(group_account.balance)
                },
                status=OperationStatus.PENDING,
                reference=generate_reference(prefix="OP-DIST"),
                expires_at=calculate_operation_expiration(days=1)
            )

            # 10. Préparer les parts individuelles
            distribution = prepare_group_distribution(operation)

            if distribution is None:
                raise ValueError(
                    "Impossible de préparer la distribution du solde."
                )

            # 11. Créer les validations pour les validateurs
            for validator in validators:
                OperationValidation.objects.create(
                    operation=operation,
                    validator_phone_number=validator.phone_number,
                    validation_reference=f"VAL-{uuid.uuid4().hex[:8]}"
                )

            # 12. Notifier les validateurs
            notify_operation_status(
                source=operation,
                event=OperationEvent.DISTRIBUTION_REQUESTED
            )

        return True, "Demande de distribution envoyée avec succès."

    except ValueError as error:
        return False, str(error)

@transaction.atomic
def execute_group_distribution(operation: Operation) -> bool:
    """
    Exécute une distribution approuvée.

    Débite le compte du groupe et crédite tous les bénéficiaires.
    Tous les transferts sont atomiques.
    """

    # 1. Verrouiller l'opération
    operation = Operation.objects.select_for_update().get(
        pk=operation.pk
    )

    if operation.operation_type != OperationType.DISTRIBUTION:
        return False

    if operation.status != OperationStatus.APPROVED:
        return False

    # 2. Récupérer et verrouiller la distribution
    try:
        distribution = GroupDistribution.objects.select_for_update().get(
            operation=operation
        )
    except GroupDistribution.DoesNotExist:
        raise ValueError("La distribution est introuvable.")

    if distribution.status == DistributionStatus.COMPLETED:
        return False

    if distribution.status != DistributionStatus.APPROVED:
        return False

    # 3. Verrouiller le compte source
    group_account = Account.objects.select_for_update().get(
        pk=distribution.source_account_id,
        is_active=True
    )

    # 4. Récupérer et verrouiller toutes les parts
    shares = list(
        GroupDistributionShare.objects.select_for_update().filter(
            distribution=distribution
        ).order_by("beneficiary_phone_number")
    )

    if not shares:
        raise ValueError("Aucun bénéficiaire n'est enregistré.")

    # 5. Vérifier la cohérence des montants
    total_shares = sum(
        (share.amount for share in shares),
        Decimal("0.00")
    )

    if total_shares != distribution.total_amount:
        raise ValueError(
            "Le total des parts ne correspond pas au montant à distribuer."
        )

    # Le solde doit être identique à celui utilisé lors de la préparation.
    if group_account.balance != distribution.total_amount:
        raise ValueError(
            "Le solde du groupe a changé depuis la préparation "
            "de la distribution."
        )

    now = timezone.now()

    # 6. Créditer chaque bénéficiaire
    for share in shares:

        # Récupérer ou créer le compte du bénéficiaire
        beneficiary_account, _ = Account.objects.get_or_create(
            owner_type="USER",
            owner_phone_number=share.beneficiary_phone_number,
            defaults={
                "balance": Decimal("0.00"),
                "is_active": True
            }
        )

        # Verrouiller son compte
        beneficiary_account = Account.objects.select_for_update().get(
            pk=beneficiary_account.pk
        )

        if not beneficiary_account.is_active:
            raise ValueError(
                f"Le compte du bénéficiaire "
                f"{share.beneficiary_phone_number} est inactif."
            )

        # Créditer le bénéficiaire
        beneficiary_account.balance += share.amount

        beneficiary_account.save(
            update_fields=["balance"]
        )

        # Enregistrer le transfert
        share.credited_account = beneficiary_account
        share.executed_at = now

        share.save(
            update_fields=[
                "credited_account",
                "executed_at"
            ]
        )

    # 7. Débiter le compte du groupe
    group_account.balance -= distribution.total_amount

    group_account.save(
        update_fields=["balance"]
    )

    # 8. Terminer la distribution
    distribution.status = DistributionStatus.COMPLETED
    distribution.executed_at = now

    distribution.save(
        update_fields=["status", "executed_at"]
    )

    # 9. Terminer l'opération
    operation.mark_completed()

    # 10. Notifier après validation de la transaction SQL
    transaction.on_commit(
        lambda: notify_operation_status(
            source=operation,
            event=OperationEvent.DISTRIBUTION_COMPLETED
        )
    )

    return True

def respond_to_group_distribution(
    *,
    operation,
    validator_phone: str,
    accept: bool,
    rejection_reason: str | None = None
) -> tuple[bool, str]:

    notification_event = None
    notification_source = None
    notification_actor = None

    success = False
    message = ""

    with transaction.atomic():

        # 1. Verrouiller l'opération
        operation = (
            Operation.objects
            .select_for_update()
            .select_related("group")
            .get(pk=operation.pk)
        )

        if operation.operation_type != OperationType.DISTRIBUTION:
            return False, "Cette opération n'est pas une distribution."

        if operation.status != OperationStatus.PENDING:
            return False, "Cette demande n'est plus en attente."

        # 2. Vérifier l'expiration
        now = timezone.now()

        distribution = (
            GroupDistribution.objects
            .select_for_update()
            .get(operation=operation)
        )

        if operation.expires_at <= now:

            operation.status = OperationStatus.EXPIRED
            operation.resolved_at = now
            operation.save(update_fields=["status", "resolved_at"])

            distribution.status = DistributionStatus.EXPIRED
            distribution.save(update_fields=["status"])

            notification_event = OperationEvent.DISTRIBUTION_EXPIRED
            notification_source = operation

            message = "Cette demande de distribution a expiré."

        else:

            # 3. Récupérer et verrouiller la validation du validateur
            validation = (
                OperationValidation.objects
                .select_for_update()
                .get(
                    operation=operation,
                    validator_phone_number=validator_phone
                )
            )

            if validation.status != ValidationStatus.PENDING:
                return False, "Vous avez déjà répondu à cette demande."

            # 4. Enregistrer la réponse
            validation.status = (
                ValidationStatus.ACCEPTED
                if accept
                else ValidationStatus.REJECTED
            )

            validation.rejection_reason = (
                None if accept else rejection_reason
            )

            validation.validated_at = now

            validation.save(
                update_fields=[
                    "status",
                    "rejection_reason",
                    "validated_at"
                ]
            )

            # 5. Calculer les réponses
            accepted_count = operation.validations.filter(
                status=ValidationStatus.ACCEPTED
            ).count()

            pending_count = operation.validations.filter(
                status=ValidationStatus.PENDING
            ).count()

            quorum = operation.group.quorum

            # 6. Cas 1 : quorum atteint
            if accepted_count >= quorum:

                distribution.status = DistributionStatus.APPROVED
                distribution.save(update_fields=["status"])

                operation.status = OperationStatus.APPROVED
                operation.save(update_fields=["status"])

                # Exécuter immédiatement la distribution
                executed = execute_group_distribution(operation)

                if not executed:
                    raise ValueError(
                        "Impossible d'exécuter la distribution."
                    )

                success = True
                message = (
                    "Le quorum est atteint. "
                    "La distribution a été exécutée avec succès."
                )

                # La notification DISTRIBUTION_COMPLETED
                # est déjà déclenchée par execute_group_distribution().

            # 7. Cas 2 : quorum impossible à atteindre
            elif accepted_count + pending_count < quorum:

                operation.mark_rejected()

                distribution.status = DistributionStatus.REJECTED
                distribution.save(update_fields=["status"])

                notification_event = OperationEvent.DISTRIBUTION_REJECTED
                notification_source = operation
                notification_actor = validator_phone

                message = (
                    "La demande de distribution est rejetée, "
                    "car le quorum ne peut plus être atteint."
                )

            # 8. Cas 3 : attendre les autres validateurs
            else:

                notification_event = (
                    OperationEvent.DISTRIBUTION_VALIDATION_RECORDED
                )

                notification_source = operation
                notification_actor = validator_phone

                success = True
                message = (
                    "Votre réponse a été enregistrée. "
                    "En attente des autres validateurs."
                )

    # 9. Envoyer les notifications après la transaction
    if notification_event and notification_source:

        notify_operation_status(
            source=notification_source,
            event=notification_event,
            actor_phone=notification_actor
        )

    return success, message
