# groups/services/operation_service.py

from datetime import datetime, time, timedelta
from django.utils import timezone
from django.db import transaction
# from groups.serializers import operation
from groups.services.group_rules import *
from groups.models import Operation, OperationType, OperationStatus, GroupMembership, GroupRole, OperationValidation, ValidationStatus
import uuid
from groups.services.security_detection import detect_financial_anomalies, detect_repeated_requests
from notifications.services.operation_notifications import notify_operation_status
from notifications.constants import OperationEvent
from django.contrib.auth import get_user_model
from django.db import transaction
from notifications.services.email_service import send_templated_email_async
from datetime import datetime, timedelta, timezone as dt_timezone
from groups.services.distribution import prepare_group_distribution

User = get_user_model()

from groups.models import (
    ValidationGroup,
    GroupMembership,
    GroupRole,
    Operation,
    OperationValidation,
    OperationType,
    OperationStatus,
    OperationValidation,
    Transaction
)
from groups.utils import generate_reference  # on va la créer juste après
from groups.services.group_rules import can_add_validator, can_remove_validator
from groups.services.group_rules import can_delete_group
from django.db import transaction



import uuid


def calculate_operation_expiration(days: int = 2) -> datetime:
    local_tz = timezone.get_current_timezone()           # UTC+3 (selon TIME_ZONE dans settings.py)
    now_local = timezone.localtime(timezone.now(), local_tz)  # heure locale
    future_date = now_local + timedelta(days=days)
    expires_at = future_date.replace(hour=0, minute=0, second=0, microsecond=0)
    return expires_at


def create_operation(
    group: ValidationGroup,
    initiator_phone: str,
    operation_type: str,
    payload: dict | None = None
) -> tuple[bool, str | None, Operation | None]:

    # 1️⃣ vérifier que le groupe est actif
    if not group.is_active:
        return False, "Le groupe n’est pas actif", None

    # 2️⃣ vérifier que l’initiateur appartient au groupe
    try:
        initiator_membership = GroupMembership.objects.get(
            group=group,
            phone_number=initiator_phone,
            left_at__isnull=True
        )
    except GroupMembership.DoesNotExist:
        return False, "Vous n’appartenez pas à ce groupe", None

    # 3️⃣ récupérer les validateurs actifs (sans l’initiateur)
    validators = GroupMembership.objects.filter(
        group=group,
        role=GroupRole.VALIDATOR,
        # is_active=True,
        left_at__isnull=True
    )

    if not validators.exists():
        return False, "Aucun validateur actif dans ce groupe", None

    expires_at = calculate_operation_expiration(days=2)

    # 4️⃣ création atomique
    with transaction.atomic():

        operation = Operation.objects.create(
            group=group,
            initiator_phone_number=initiator_phone,
            operation_type=operation_type,
            payload=payload,
            expires_at=expires_at,
            reference=generate_reference(prefix="OP")
        )

        # 5️⃣ créer les validations
        for validator in validators:
            OperationValidation.objects.create(
                operation=operation,
                validator_phone_number=validator.phone_number,
                validation_reference=generate_reference(prefix="VAL")
            )

    return True, None, operation


def request_add_validator(
    *,
    group: ValidationGroup,
    initiator_phone: str,
    validator_phone: str,
    validator_cin: str
) -> tuple[bool, str | None]:

    if group.initiator_phone_number != initiator_phone:
        return False, "Seul l’initiateur peut ajouter un validateur"

    if not group.is_active:
        return False, "Le groupe n’est pas actif"

    allowed, reason = can_add_validator(
        group=group,
        initiator_phone=initiator_phone,
        validator_phone=validator_phone,
        validator_cin=validator_cin
    )
    if not allowed:
        return False, reason

    with transaction.atomic():

        operation = Operation.objects.create(
            group=group,
            initiator_phone_number=initiator_phone,
            operation_type=OperationType.ADD_VALIDATOR,
            reference=f"OP-ADD-{uuid.uuid4().hex[:8]}",
            payload={
                "validator_phone_number": validator_phone,
                "cin": validator_cin
            },
            status=OperationStatus.PENDING,
            expires_at=calculate_operation_expiration(days=2)
        )

        validators = group.memberships.filter(
            role=GroupRole.VALIDATOR,
            left_at__isnull=True
        )

        OperationValidation.objects.bulk_create([
            OperationValidation(
                operation=operation,
                validator_phone_number=v.phone_number,
                validation_reference=f"VAL-{uuid.uuid4().hex[:8]}",
                status=ValidationStatus.PENDING
            )
            for v in validators
        ])

    # 🔔 NOTIFICATION DES VALIDATEURS ACTUELS
    notify_operation_status(
        source=operation,
        event=OperationEvent.ADD_VALIDATOR_REQUESTED,
        actor_phone=initiator_phone
    )
    # 📧 Récupérer les emails des validateurs
    validator_phones = [v.phone_number for v in validators]
    
    if validator_phones:
        users = User.objects.filter(phone_number__in=validator_phones)
        emails = [u.email for u in users if u.email]

        # 📧 Contexte du template
        if emails:
            context = {
                "initiator": initiator_phone,
                "validator_phone": validator_phone,
                "validator_cin": validator_cin,
                "group_name": group.group_name,
                "reference": operation.reference,
            }

            # 📧 Envoi après commit
            transaction.on_commit(lambda: send_templated_email_async(
                subject="Nouvelle demande d'ajout de validateur",
                template_name="validator_addition_requested.html",
                context=context,
                recipients=emails
            ))
    return True, "Demande d’ajout de validateur envoyée"


def request_remove_validator(
    *,
    group: ValidationGroup,
    initiator_phone: str,
    validator_phone: str,
) -> tuple[bool, str | None]:

    # 🔒 Seul l’initiateur
    if group.initiator_phone_number != initiator_phone:
        return False, "Seul l’initiateur peut supprimer un validateur"

    if not group.is_active:
        return False, "Le groupe n’est pas actif"

    # ✅ Règle métier dédiée
    allowed, reason = can_remove_validator(
        group=group,
        # initiator_phone=initiator_phone,
        validator_phone_to_remove=validator_phone,
    )
    if not allowed:
        return False, reason

    with transaction.atomic():

        operation = Operation.objects.create(
            group=group,
            initiator_phone_number=initiator_phone,
            operation_type=OperationType.REMOVE_VALIDATOR,
            reference=f"OP-REM-{uuid.uuid4().hex[:8]}",
            payload={
                "validator_phone_number": validator_phone,
            },
            status=OperationStatus.PENDING,
            expires_at=calculate_operation_expiration(days=2)
        )

        validators = group.memberships.filter(
            role=GroupRole.VALIDATOR,
            left_at__isnull=True
        ).exclude(phone_number=validator_phone)

        OperationValidation.objects.bulk_create([
            OperationValidation(
                operation=operation,
                validator_phone_number=v.phone_number,
                validation_reference=f"VAL-{uuid.uuid4().hex[:8]}",
                status=OperationStatus.PENDING
            )
            for v in validators
        ])

        # Notification
        notify_operation_status(
            source=operation,
            event=OperationEvent.REMOVE_VALIDATOR_REQUESTED,
            actor_phone=initiator_phone
        )

        # 📧 Récupérer les emails des validateurs
        validator_phones = [v.phone_number for v in validators]
        
        if validator_phones:
            users = User.objects.filter(phone_number__in=validator_phones)
            emails = [u.email for u in users if u.email]

            # 📧 Contexte du template
            if emails:
                context = {
                    "initiator": initiator_phone,
                    "validator_to_remove": validator_phone,
                    "group_name": group.group_name,
                    "reference": operation.reference,
                }

                # 📧 Envoi après commit
                transaction.on_commit(lambda: send_templated_email_async(
                    subject="Demande de suppression de validateur",
                    template_name="validator_removal_requested.html",
                    context=context,
                    recipients=emails
                ))

    return True, "Demande de suppression de validateur envoyée"


def create_remove_validator_operation(
    *,
    group,
    initiator_phone: str,
    validator_phone_to_remove: str
) -> tuple[bool, str]:
    
    if group.initiator_phone_number != initiator_phone:
        return False,

    # 1️⃣ règle métier
    allowed, reason = can_remove_validator(
        group=group,
        validator_phone_to_remove=validator_phone_to_remove
    )
    if not allowed:
        return False, reason

    # 2️⃣ créer l’opération
    operation = Operation.objects.create(
        group=group,
        initiator_phone_number=initiator_phone,
        operation_type=OperationType.REMOVE_VALIDATOR,
        reference=f"RM-GR-{uuid.uuid4().hex[:8]}",

        payload={
            "validator_phone_to_remove": validator_phone_to_remove
        },
        expires_at=calculate_operation_expiration(days=2)
    )

    # 3️⃣ récupérer les validateurs concernés
    validators = GroupMembership.objects.filter(
        group=group,
        role=GroupRole.VALIDATOR,
        left_at__isnull=True
    ).exclude(phone_number=initiator_phone)

    # 4️⃣ créer les validations
    OperationValidation.objects.bulk_create([
        OperationValidation(
            operation=operation,
            validation_reference=str(uuid.uuid4()),
            validator_phone_number=v.phone_number
        )
        for v in validators
    ])

    return True, "Demande de suppression envoyée aux validateurs"


def create_delete_group_operation(
    group,
    initiator_phone: str
):
    # 1️⃣ règle : seul l’initiateur
    if group.initiator_phone_number != initiator_phone:
        return False, "Seul l’initiateur peut supprimer le groupe"

    # 2️⃣ vérifier qu’il n’y a pas déjà une suppression en cours
    if group.operations.filter(
        operation_type=OperationType.DELETE_GROUP,
        status=OperationStatus.PENDING
    ).exists():
        return False, "Une demande de suppression est déjà en cours"

    # 3️⃣ créer l’opération
    operation = Operation.objects.create(
        group=group,
        initiator_phone_number=initiator_phone,
        operation_type=OperationType.DELETE_GROUP,
        reference=f"OP-DEL-{uuid.uuid4().hex[:8]}",
        expires_at=calculate_operation_expiration(days=2)
    )

    # créer les validations (TOUS les validateurs)
    validators = GroupMembership.objects.filter(
        group=group,
        role=GroupRole.VALIDATOR,
        left_at__isnull=True
    )

    for v in validators:
        operation.validations.create(
            validator_phone_number=v.phone_number,
            validation_reference=f"VAL-{uuid.uuid4().hex[:8]}"
        )

    # Envoi email aux validateurs
    validator_phones = [v.phone_number for v in validators]

    if validator_phones:
        users = User.objects.filter(phone_number__in=validator_phones)
        emails = [u.email for u in users if u.email]

        if emails:
            context = {
                "initiator": initiator_phone,
                "validator_phone": validator_phones,
                "group_name": group.group_name,
                "reference": operation.reference,
            }

            send_templated_email_async(
                subject="Demande de suppression de validateur",
                template_name="validator_removal_requested.html",
                context=context,
                recipients=emails
            )

    return True, "Demande de suppression envoyée aux validateurs"

    return True, operation




@transaction.atomic
def request_delete_group(*, group: ValidationGroup, initiator_phone: str):

    # 1. Verrouiller le groupe
    group = ValidationGroup.objects.select_for_update().get(
        pk=group.pk
    )

    # 2. Vérifier l'initiateur
    if group.initiator_phone_number != initiator_phone:
        return False, "Seul l'initiateur peut supprimer le groupe"

    # 3. Vérifier que le groupe est actif
    if not group.is_active:
        return False, "Le groupe est déjà inactif"

    # 4. Vérifier qu'aucune opération n'est en cours
    pending_exists = Operation.objects.filter(
        group=group,
        status=OperationStatus.PENDING
    ).exists()

    if pending_exists:
        return False, "Une opération est déjà en cours sur ce groupe"

    # 5. Vérifier le compte financier du groupe
    try:
        group_account = Account.objects.select_for_update().get(
            owner_type="GROUP",
            owner_group=group,
            is_active=True
        )
    except Account.DoesNotExist:
        return False, "Le compte financier du groupe est introuvable"

    # 6. Vérifier le solde
    if group_account.balance > 0:
        return False, (
            "Impossible de supprimer le groupe : "
            "son solde est encore positif. "
            "Veuillez d'abord demander la distribution du solde."
        )

    if group_account.balance < 0:
        return False, (
            "Impossible de supprimer le groupe : "
            "son solde est négatif. "
            "Une vérification financière est nécessaire."
        )

    # 7. Créer l'opération de suppression
    operation = Operation.objects.create(
        group=group,
        operation_type=OperationType.DELETE_GROUP,
        initiator_phone_number=initiator_phone,
        payload={},
        status=OperationStatus.PENDING,
        reference=generate_reference(prefix="OP-DEL"),
        expires_at=calculate_operation_expiration(days=1)
    )

    # 8. Créer les validations des validateurs actifs
    validators = GroupMembership.objects.filter(
        group=group,
        role=GroupRole.VALIDATOR,
        left_at__isnull=True,
        is_active=True
    )

    for v in validators:
        OperationValidation.objects.create(
            operation=operation,
            validator_phone_number=v.phone_number,
            validation_reference=f"VAL-{uuid.uuid4().hex[:8]}"
        )

    # 9. Envoyer les notifications
    notify_operation_status(
        source=operation,
        event=OperationEvent.DELETE_GROUP_REQUESTED
    )

    return True, "Demande de suppression envoyée"

def cancel_operation(operation: Operation, user_phone: str) -> tuple[bool, str | None]:

    if operation.initiator_phone_number != user_phone:
        return False, "Vous ne pouvez pas annuler cette opération"

    if operation.status != OperationStatus.PENDING:
        return False, "Seules les opérations en attente peuvent être annulées"

    if operation.expires_at and operation.expires_at < timezone.now():
        return False, "Cette opération est déjà expirée"

    with transaction.atomic():

        operation.status = OperationStatus.CANCELLED
        operation.resolved_at = timezone.now()
        operation.save(update_fields=["status", "resolved_at"])

        operation.validations.update(
            status=OperationStatus.CANCELLED
        )

        # notify_operation_status(
        #     source=operation,
        #     event=OperationEvent.OPERATION_CANCELLED,
        #     actor_phone=user_phone
        # )

    return True, "Opération annulée avec succès"


def request_transaction(
    *,
    group: ValidationGroup,
    initiator_phone: str,
    recipient_phone: str,
    reason: str,
    amount: Decimal,
) -> tuple[bool, str | None]:

    # 🔒 Seul initiateur
    if group.initiator_phone_number != initiator_phone:
        return False, "Seul l’initiateur peut créer une transaction"

    if not group.is_active:
        return False, "Le groupe n’est pas actif"
    
    if not reason or len(reason.strip()) < 3:
        return False, "Veuillez fournir une raison valide pour la transaction"

    # ✅ Règles métier spécifiques
    allowed, rejection_message = can_request_transaction(
        group=group,
        amount=amount
    )

    if not allowed:
        return False, rejection_message

    with transaction.atomic():

        operation = Operation.objects.create(
            group=group,
            initiator_phone_number=initiator_phone,
            operation_type=OperationType.TRANSACTION,
            reference=f"OP-TXN-{uuid.uuid4().hex[:8]}",
            payload={
                "recipient_phone_number": recipient_phone,
                "amount": str(amount),
                "reason": reason
            },
            status=OperationStatus.PENDING,
            expires_at=calculate_operation_expiration(days=2)
        )

        # Créer l'objet Transaction
        tx = Transaction.objects.create(
            operation=operation,
            recipient_phone_number=recipient_phone,
            amount=amount,
            reason=reason,
            reference=f"TXN-{uuid.uuid4().hex[:8]}"
        )

        # Détecter les demandes de transaction répétées
        detect_repeated_requests(operation)

        # Valeur par défaut
        group_balance_at_request = None

        # Récupérer le compte du groupe
        group_account = Account.objects.filter(
            owner_type="GROUP",
            owner_group=group,
            is_active=True
        ).first()

        if group_account:
            group_balance_at_request = group_account.balance

        # Détecter les anomalies financières
        detect_financial_anomalies(
            tx=tx,
            group_balance_at_request=group_balance_at_request
        )

        validators = group.memberships.filter(
            role=GroupRole.VALIDATOR,
            left_at__isnull=True
        )

        OperationValidation.objects.bulk_create([
            OperationValidation(
                operation=operation,
                validator_phone_number=v.phone_number,
                validation_reference=f"VAL-{uuid.uuid4().hex[:8]}",
                status=OperationStatus.PENDING
            )
            for v in validators
        ])

        notify_operation_status(
            source=operation,
            event=OperationEvent.TRANSACTION_REQUESTED,
            actor_phone=initiator_phone
        )

                # 📧 Récupérer les emails des validateurs
        validator_phones = [v.phone_number for v in validators]

        users = User.objects.filter(phone_number__in=validator_phones)
        emails = [u.email for u in users if u.email]

        # 📧 Contexte du template
        context = {
            "initiator": initiator_phone,
            "recipient": recipient_phone,
            "amount": str(amount),
            "reference": operation.reference,
        }

        # 📧 Envoi après commit
        transaction.on_commit(lambda: send_templated_email_async(
            subject="Nouvelle transaction à valider",
            template_name="operation_created.html",
            context=context,
            recipients=emails
        ))


    return True, "Demande de transaction envoyée pour validation"


