import logging
from decimal import Decimal

from groups.models import Transaction, SecurityAlert

logger = logging.getLogger(__name__)


from django.contrib.auth import get_user_model

from groups.models import GroupMembership, GroupRole

User = get_user_model()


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
