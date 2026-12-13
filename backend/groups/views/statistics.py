from rest_framework.views import APIView, Response
from rest_framework.permissions import IsAuthenticated

from groups.models import Transaction, ValidationGroup
from groups.models import GroupMembership, Operation, OperationStatus, OperationType
from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from decimal import Decimal
from django.utils import timezone
from datetime import datetime, timedelta, time
from django.db.models.functions import TruncHour, TruncDay
from django.db.models import Sum, Avg
import calendar

class GroupOperationStatisticsAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, group_id):
        phone = request.user.phone_number
        group = get_object_or_404(ValidationGroup, id=group_id)

        is_initiator = group.initiator_phone_number == phone
        is_member = GroupMembership.objects.filter(
            group=group, phone_number=phone, left_at__isnull=True
        ).exists()

        if not (is_initiator or is_member):
            return Response(
                {"detail": "Vous n'avez pas accès aux statistiques de ce groupe."},
                status=status.HTTP_403_FORBIDDEN,
            )

        operations = Operation.objects.filter(
            group=group,
            operation_type__in=NON_FINANCIAL_OPERATION_TYPES,
        )

        counts = operations.aggregate(
            total=Count("id"),
            successful=Count("id", filter=Q(status__in=SUCCESSFUL_STATUSES)),
            rejected=Count("id", filter=Q(status=OperationStatus.REJECTED)),
            pending=Count("id", filter=Q(status=OperationStatus.PENDING)),
        )

        by_type = {
            row["operation_type"]: row["count"]
            for row in operations.values("operation_type").annotate(count=Count("id"))
        }

        resolved = counts["successful"] + counts["rejected"]
        success_rate = round(counts["successful"] / resolved * 100, 2) if resolved else 0

        return Response({
            "group_id": group.id,
            "group_name": group.group_name,
            "total_operations": counts["total"],
            "successful_operations": counts["successful"],
            "rejected_operations": counts["rejected"],
            "pending_operations": counts["pending"],
            "success_rate": success_rate,
            "by_type": [
                {"operation_type": t, "count": by_type.get(t, 0)}
                for t in NON_FINANCIAL_OPERATION_TYPES
            ],
        })

class GroupTransactionsStatsAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, group_id):
        from django.db.models import Sum, Count, Avg, Q
        from django.utils import timezone
        from datetime import timedelta

        # 1️⃣ Vérifier groupe
        group = get_object_or_404(ValidationGroup, id=group_id)

        # 2️⃣ Vérifier appartenance
        is_member = GroupMembership.objects.filter(
            group=group,
            phone_number=request.user.phone_number,
            left_at__isnull=True
        ).exists()

        if not is_member:
            return Response(
                {"detail": "Accès refusé"},
                status=403
            )

        # 3️⃣ Récupérer uniquement les transactions complétées du groupe
        transactions = Transaction.objects.select_related("operation").filter(
            operation__group=group,
            operation__status=OperationStatus.COMPLETED
        )

        # 4️⃣ Statistiques globales
        total_transactions = transactions.count()
        
        stats_by_status = transactions.values("operation__status").annotate(
            count=Count("id"),
            total_amount=Sum("amount"),
            avg_amount=Avg("amount")
        )

        # 5️⃣ Montants
        total_amount_completed = transactions.aggregate(Sum("amount"))["amount__sum"] or Decimal(0)

        total_amount_pending = Decimal(0)

        total_amount_rejected = Decimal(0)

        avg_transaction_amount = transactions.aggregate(Avg("amount"))["amount__avg"] or Decimal(0)

        # 6️⃣ Top destinataires
        top_recipients = transactions.values("recipient_phone_number").annotate(
            count=Count("id"),
            total_amount=Sum("amount")
        ).order_by("-total_amount")[:5]

        # 7️⃣ Top initiateurs
        top_initiators = transactions.values("operation__initiator_phone_number").annotate(
            count=Count("id"),
            total_amount=Sum("amount")
        ).order_by("-total_amount")[:5]

        # 8️⃣ Transactions par jour (derniers 30 jours) - uniquement complétées
        thirty_days_ago = timezone.now() - timedelta(days=30)
        transactions_last_30_days = transactions.filter(
            operation__created_at__gte=thirty_days_ago
        ).values("operation__created_at__date").annotate(
            count=Count("id"),
            total_amount=Sum("amount")
        ).order_by("operation__created_at__date")

        # 9️⃣ Formater les données
        data = {
            "summary": {
                "total_transactions": total_transactions,
                "total_amount_completed": str(total_amount_completed),
                "total_amount_pending": str(total_amount_pending),
                "total_amount_rejected": str(total_amount_rejected),
                "avg_transaction_amount": str(round(avg_transaction_amount, 2)),
                "group_name": group.group_name,
            },
            "by_status": [
                {
                    "status": item["operation__status"],
                    "count": item["count"],
                    "total_amount": str(item["total_amount"] or Decimal(0)),
                    "avg_amount": str(round(item["avg_amount"] or Decimal(0), 2))
                }
                for item in stats_by_status
            ],
            "top_recipients": [
                {
                    "phone_number": item["recipient_phone_number"],
                    "transaction_count": item["count"],
                    "total_amount": str(item["total_amount"] or Decimal(0))
                }
                for item in top_recipients
            ],
            "top_initiators": [
                {
                    "phone_number": item["operation__initiator_phone_number"],
                    "transaction_count": item["count"],
                    "total_amount": str(item["total_amount"] or Decimal(0))
                }
                for item in top_initiators
            ],
            "last_30_days": [
                {
                    "date": str(item["operation__created_at__date"]),
                    "count": item["count"],
                    "total_amount": str(item["total_amount"] or Decimal(0))
                }
                for item in transactions_last_30_days
            ]
        }

        return Response(data, status=status.HTTP_200_OK)

class GroupStatisticsAPIView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request, group_id):

        phone = request.user.phone_number

        # 1. Récupérer le groupe
        group = get_object_or_404(
            ValidationGroup,
            id=group_id
        )

        # 2. Vérifier les droits d'accès
        is_initiator = (
            group.initiator_phone_number == phone
        )

        is_member = GroupMembership.objects.filter(
            group=group,
            phone_number=phone,
            is_active=True,
            left_at__isnull=True
        ).exists()

        if not (is_initiator or is_member):
            return Response(
                {"detail": "Vous n'avez pas accès aux statistiques de ce groupe."},
                status=403
            )

        # 3. Récupérer les transactions du groupe
        transactions = Transaction.objects.filter(
            operation__group=group,
            operation__operation_type=OperationType.TRANSACTION
        )

        # 4. Transactions réussies
        successful = transactions.filter(
            operation__status=OperationStatus.COMPLETED,
            executed_at__isnull=False
        ).count()

        # 5. Transactions échouées
        failed = transactions.filter(
            operation__status=OperationStatus.REJECTED
        ).count()


        expired = transactions.filter(
            Q(operation__status=OperationStatus.EXPIRED)
            | Q(
                operation__status=OperationStatus.PENDING,
                operation__expires_at__lte=timezone.now(),
            )
        ).count()

        # 6. Calcul du taux de réussite
        total_resolved = successful + failed

        success_rate = (
            (successful / total_resolved) * 100
            if total_resolved > 0
            else 0
        )

        
        # 7. Déterminer la période demandée
        period = request.query_params.get("period", "day")

        if period not in ["day", "week", "month"]:
            return Response(
                {"detail": "Période invalide. Utilisez day, week ou month."},
                status=400
            )

        now = timezone.localtime(timezone.now())
        today = now.date()
        current_tz = timezone.get_current_timezone()

        # 8. Déterminer les dates de début et de fin
        if period == "day":
            start_date = today
            end_date = today + timedelta(days=1)

        elif period == "week":
            start_date = today - timedelta(days=today.weekday())
            end_date = start_date + timedelta(days=7)

        else:
            start_date = today.replace(day=1)

            if today.month == 12:
                end_date = today.replace(
                    year=today.year + 1,
                    month=1,
                    day=1
                )
            else:
                end_date = today.replace(
                    month=today.month + 1,
                    day=1
                )

        start_datetime = timezone.make_aware(
            datetime.combine(start_date, time.min),
            current_tz
        )

        end_datetime = timezone.make_aware(
            datetime.combine(end_date, time.min),
            current_tz
        )

        # 9. Récupérer uniquement les transactions exécutées
        period_transactions = transactions.filter(
            operation__status=OperationStatus.COMPLETED,
            executed_at__isnull=False,
            executed_at__gte=start_datetime,
            executed_at__lt=end_datetime
        )

        # 10. Regrouper les montants
        if period == "day":
            grouped = (
                period_transactions
                .annotate(bucket=TruncHour(
                    "executed_at",
                    tzinfo=current_tz
                ))
                .values("bucket")
                .annotate(total=Sum("amount"))
                .order_by("bucket")
            )

            amounts = {
                timezone.localtime(item["bucket"]).hour:
                    item["total"]
                for item in grouped
            }

            chart_data = [
                {
                    "label": f"{hour:02d}:00",
                    "total": str(amounts.get(hour, 0))
                }
                for hour in range(24)
            ]

        else:
            grouped = (
                period_transactions
                .annotate(bucket=TruncDay(
                    "executed_at",
                    tzinfo=current_tz
                ))
                .values("bucket")
                .annotate(total=Sum("amount"))
                .order_by("bucket")
            )

            amounts = {
                timezone.localtime(item["bucket"]).date():
                    item["total"]
                for item in grouped
            }

            if period == "week":
                day_names = [
                    "Lundi", "Mardi", "Mercredi",
                    "Jeudi", "Vendredi", "Samedi", "Dimanche"
                ]

                dates = [
                    start_date + timedelta(days=i)
                    for i in range(7)
                ]

                chart_data = [
                    {
                        "label": day_names[i],
                        "date": str(date),
                        "total": str(amounts.get(date, 0))
                    }
                    for i, date in enumerate(dates)
                ]

            else:
                number_of_days = calendar.monthrange(
                    today.year,
                    today.month
                )[1]

                dates = [
                    start_date + timedelta(days=i)
                    for i in range(number_of_days)
                ]

                chart_data = [
                    {
                        "label": date.strftime("%d"),
                        "date": str(date),
                        "total": str(amounts.get(date, 0))
                    }
                    for date in dates
                ]


        # . Réponse API
        return Response({
            "group_id": group.id,
            "group_name": group.group_name,
            "total_transactions": total_resolved,
            "successful_transactions": successful,
            "failed_transactions": failed,
            "expired_transactions": expired,
            "success_rate": round(success_rate, 2),
            "chart": {
                "period": period,
                "unit": "amount",
                "data": chart_data
            }
        })

SUCCESSFUL_STATUSES = [OperationStatus.COMPLETED, OperationStatus.APPROVED]

NON_FINANCIAL_OPERATION_TYPES = [
    OperationType.ADD_VALIDATOR,
    OperationType.REMOVE_VALIDATOR,
    OperationType.DELETE_GROUP,
]

