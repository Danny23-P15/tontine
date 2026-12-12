import logging
from decimal import Decimal
from datetime import timedelta

from groups.models import OperationStatus, Transaction, SecurityAlert

from datetime import timedelta

from django.utils import timezone

from groups.models import (
    Transaction,
    SecurityAlert,
    Operation,
    GroupMembership,
    GroupRole,
)

logger = logging.getLogger(__name__)



from groups.models import GroupMembership, GroupRole



def get_security_alerts(user):
    phone_number = user.phone_number

    # Récupérer les groupes auxquels l'utilisateur appartient
    memberships = GroupMembership.objects.filter(
        phone_number=phone_number,
        is_active=True,
        left_at__isnull=True
    )

    group_ids = memberships.values_list("group_id", flat=True)

    # Récupérer uniquement les alertes de ces groupes
    alerts = SecurityAlert.objects.filter(
        group_id__in=group_ids
    ).select_related("group", "operation").order_by("-created_at")

    return alerts

def detect_financial_anomalies(tx, group_balance_at_request):
    """
    Détecte les anomalies financières dès la création
    d'une demande de transaction.

    Ne bloque jamais la création de la demande.
    """

    try:
        operation = tx.operation
        group = operation.group
        alerts = []

        # RÈGLE 1 : Montant supérieur à 3 fois
        # la moyenne des 10 dernières transactions exécutées.

        previous_transactions = list(
            Transaction.objects.filter(
                operation__group=group,
                operation__operation_type="TRANSACTION",
                executed_at__isnull=False
            )
            .exclude(pk=tx.pk)
            .order_by("-executed_at")
            .values_list("amount", flat=True)[:10]
        )

        if len(previous_transactions) == 10:
            average_amount = (
                sum(previous_transactions, Decimal("0"))
                / Decimal("10")
            )

            threshold = average_amount * Decimal("3")

            if tx.amount > threshold:
                alerts.append({
                    "alert_type": SecurityAlert.AlertType.HIGH_TRANSACTION_AMOUNT,
                    "severity": SecurityAlert.Severity.HIGH,
                    "title": "Montant inhabituellement élevé",
                    "description": (
                        f"La demande de transaction de {tx.amount} "
                        f"dépasse trois fois la moyenne des "
                        f"10 dernières transactions du groupe."
                    ),
                    "details": {
                        "transaction_amount": str(tx.amount),
                        "average_amount": str(average_amount),
                        "threshold": str(threshold),
                        "transactions_analyzed": 10,
                    }
                })

        # RÈGLE 2 : Montant représentant au moins
        # 50 % du solde au moment de la demande.

        if (
            group_balance_at_request is not None
            and group_balance_at_request > 0
        ):
            percentage = (
                tx.amount / group_balance_at_request
            ) * Decimal("100")

            if tx.amount >= group_balance_at_request * Decimal("0.50"):
                alerts.append({
                    "alert_type": SecurityAlert.AlertType.HIGH_BALANCE_USAGE,
                    "severity": SecurityAlert.Severity.HIGH,
                    "title": "Utilisation importante du solde",
                    "description": (
                        f"La demande de transaction de {tx.amount} "
                        f"représente {percentage:.2f}% du solde "
                        f"du groupe au moment de la demande."
                    ),
                    "details": {
                        "transaction_amount": str(tx.amount),
                        "group_balance_at_request": str(
                            group_balance_at_request
                        ),
                        "percentage_used": str(round(percentage, 2)),
                    }
                })

        # Enregistrer les alertes détectées.

        for alert in alerts:
            SecurityAlert.objects.create(
                group=group,
                operation=operation,
                user_phone_number=operation.initiator_phone_number,
                alert_type=alert["alert_type"],
                severity=alert["severity"],
                title=alert["title"],
                description=alert["description"],
                details=alert["details"],
            )

        return len(alerts)

    except Exception:
        logger.exception(
            "Erreur lors de la détection des anomalies financières "
            "pour l'opération %s",
            tx.operation.reference
        )

        return 0

def get_security_alerts(user):
    phone_number = user.phone_number

    memberships = GroupMembership.objects.filter(
        phone_number=phone_number,
        is_active=True,
        left_at__isnull=True
    )

    group_ids = memberships.values_list("group_id", flat=True)

    alerts = SecurityAlert.objects.filter(
        group_id__in=group_ids
    ).select_related(
        "group", "operation"
    ).order_by("-created_at")

    return alerts


def get_security_alert_detail(user, alert_id):
    phone_number = user.phone_number

    # Vérifier que l'utilisateur appartient au groupe
    memberships = GroupMembership.objects.filter(
        phone_number=phone_number,
        is_active=True,
        left_at__isnull=True
    )

    group_ids = memberships.values_list("group_id", flat=True)

    # Récupérer uniquement une alerte accessible
    alert = SecurityAlert.objects.filter(
        id=alert_id,
        group_id__in=group_ids
    ).select_related(
        "group", "operation"
    ).first()

    return alert


def detect_repeated_requests(operation):
    """
    Détecte au moins 3 demandes de transaction effectuées
    par le même initiateur dans un même groupe en 10 minutes.

    Les demandes annulées ne sont pas comptabilisées.
    Cette détection ne bloque jamais les opérations.
    """

    try:
        # Cette détection concerne uniquement les transactions.
        if operation.operation_type != "TRANSACTION":
            return 0

        # Début de la période de surveillance.
        window_start = operation.created_at - timedelta(minutes=10)

        # Rechercher les demandes de transaction similaires
        # par leur initiateur et leur groupe.
        requests = Operation.objects.filter(
            group=operation.group,
            initiator_phone_number=operation.initiator_phone_number,
            operation_type="TRANSACTION",
            created_at__gte=window_start,
            created_at__lte=operation.created_at,
        ).exclude(
            status=OperationStatus.CANCELLED
        )

        total_requests = requests.count()

        # Il faut au moins 3 demandes.
        if total_requests < 3:
            return 0

        # Éviter de créer plusieurs alertes pour la même période.
        existing_alert = SecurityAlert.objects.filter(
            group=operation.group,
            alert_type=SecurityAlert.AlertType.REPEATED_REQUESTS,
            created_at__gte=window_start,
            user_phone_number=operation.initiator_phone_number,
        ).exists()

        if existing_alert:
            return 0

        # Créer l'alerte.
        SecurityAlert.objects.create(
            group=operation.group,
            operation=operation,
            user_phone_number=operation.initiator_phone_number,
            alert_type=SecurityAlert.AlertType.REPEATED_REQUESTS,
            severity=SecurityAlert.Severity.MEDIUM,
            title="Demandes de transaction répétées",
            description=(
                f"L'initiateur a effectué {total_requests} demandes "
                f"de transaction en moins de 10 minutes dans ce groupe."
            ),
            details={
                "initiator_phone_number": operation.initiator_phone_number,
                "total_requests": total_requests,
                "period_minutes": 10,
            }
        )

        logger.warning(
            "Demandes de transaction répétées détectées "
            "pour le groupe %s et l'initiateur %s",
            operation.group_id,
            operation.initiator_phone_number
        )

        return 1

    except Exception:
        logger.exception(
            "Erreur lors de la détection des demandes répétées "
            "pour l'opération %s",
            operation.reference
        )
        return 0


def detect_repeated_attempts(operation):
    """
    Détecte au moins 3 nouvelles demandes de transaction
    similaires après le rejet d'une première transaction,
    dans un délai de 24 heures.

    Une transaction est similaire si elle possède :
    - le même groupe ;
    - le même initiateur ;
    - le même destinataire ;
    - le même montant.

    Le motif n'est pas pris en compte.
    Cette détection ne bloque jamais les demandes.
    """

    try:
        if operation.operation_type != "TRANSACTION":
            return 0

        transaction = Transaction.objects.filter(
            operation=operation
        ).first()

        if not transaction:
            return 0

        # Rechercher une transaction similaire précédemment rejetée.
        rejected_operation = Operation.objects.filter(
            group=operation.group,
            initiator_phone_number=operation.initiator_phone_number,
            operation_type="TRANSACTION",
            status=OperationStatus.REJECTED,
            resolved_at__gte=operation.created_at - timedelta(hours=24),
            resolved_at__lt=operation.created_at,
            transaction__recipient_phone_number=transaction.recipient_phone_number,
            transaction__amount=transaction.amount,
        ).order_by("-resolved_at").first()

        if not rejected_operation:
            return 0

        rejection_date = rejected_operation.resolved_at

        # Compter les nouvelles demandes similaires après le refus.
        repeated_requests = Operation.objects.filter(
            group=operation.group,
            initiator_phone_number=operation.initiator_phone_number,
            operation_type="TRANSACTION",
            created_at__gt=rejection_date,
            created_at__lte=operation.created_at,
            transaction__recipient_phone_number=transaction.recipient_phone_number,
            transaction__amount=transaction.amount,
        )

        total_attempts = repeated_requests.count()

        # Il faut au moins 3 nouvelles demandes.
        if total_attempts < 3:
            return 0

        # Éviter plusieurs alertes pour le même refus initial.
        existing_alert = SecurityAlert.objects.filter(
            group=operation.group,
            alert_type=SecurityAlert.AlertType.REPEATED_ATTEMPTS,
            user_phone_number=operation.initiator_phone_number,
            details__rejected_operation_id=rejected_operation.id,
        ).exists()

        if existing_alert:
            return 0

        # Créer l'alerte.
        SecurityAlert.objects.create(
            group=operation.group,
            operation=operation,
            user_phone_number=operation.initiator_phone_number,
            alert_type=SecurityAlert.AlertType.REPEATED_ATTEMPTS,
            severity=SecurityAlert.Severity.HIGH,
            title="Tentatives répétées après un refus",
            description=(
                f"L'initiateur a soumis {total_attempts} nouvelles "
                f"demandes de transaction similaires après le rejet "
                f"de l'opération {rejected_operation.reference}, "
                f"dans un délai de 24 heures."
            ),
            details={
                "initiator_phone_number": operation.initiator_phone_number,
                "recipient_phone_number": transaction.recipient_phone_number,
                "amount": str(transaction.amount),
                "rejected_operation_id": rejected_operation.id,
                "rejected_operation_reference": rejected_operation.reference,
                "total_attempts": total_attempts,
                "period_hours": 24,
            }
        )

        logger.warning(
            "Tentatives répétées après refus détectées pour "
            "le groupe %s et l'initiateur %s",
            operation.group_id,
            operation.initiator_phone_number
        )

        return 1

    except Exception:
        logger.exception(
            "Erreur lors de la détection des tentatives répétées "
            "après refus pour l'opération %s",
            operation.reference
        )
        return 0
