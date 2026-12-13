import calendar

from urllib import request
from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework import status
from decimal import Decimal
from django.http import FileResponse
from groups.services.receipt_service import generate_receipt
from groups.services.distribution import request_group_distribution, respond_to_group_distribution

from django.contrib.auth import get_user_model
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.db.models import Q
from django.db.models.fields.json import KeyTextTransform

from datetime import datetime, time, timedelta

from django.db.models import Sum
from django.db.models.functions import TruncHour, TruncDay
from django.utils import timezone


from core.models import User
from groups.models import (
    Operation, OperationStatus, OperationType, Transaction,
    ValidationGroup, ValidationStatus, TemporaryGroupCreation,
    TemporaryGroupValidator, Account, GroupMembership
)
from groups.serializers import (
    AddValidatorSerializer, CreateGroupRequestSerializer,
    RemoveValidatorSerializer, RespondAddValidatorSerializer,
    RespondGroupCreationSerializer, RespondToGroupDistributionSerializer,
)

from groups.services import (
    group_creation as gc,
    group_validation as gv,
    my_groups as mg,
    initiator_groups as ig,
    group_detail as gd,
    operation_service as os,
    operation_validation as ov,
)
from groups.services.group_rules import can_add_validator_to_temp_group
from groups.services.security_detection import get_security_alert_detail, get_security_alerts
from django.db.models import Count



create_group_request = gc.create_group_request
respond_to_group_creation = gv.respond_to_group_creation
get_my_groups = mg.get_my_groups
get_initiator_groups = ig.get_initiator_groups
get_group_detail = gd.get_group_detail

request_add_validator = os.request_add_validator
request_transaction = os.request_transaction
request_remove_validator = os.request_remove_validator
request_delete_group = os.request_delete_group
cancel_operation = os.cancel_operation
create_operation = os.create_operation

respond_to_add_validator_request = ov.respond_to_add_validator_request
respond_to_remove_validator_request = ov.respond_to_remove_validator_request
respond_to_delete_group_request = ov.respond_to_delete_group_request
respond_to_transaction_request = ov.respond_to_transaction_request

NON_FINANCIAL_OPERATION_TYPES = [
    OperationType.ADD_VALIDATOR,
    OperationType.REMOVE_VALIDATOR,
    OperationType.DELETE_GROUP,
]

SUCCESSFUL_STATUSES = [OperationStatus.COMPLETED, OperationStatus.APPROVED]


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

class CreateGroupRequestAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        # Récupérer les créations de groupe en attente initiées par l'utilisateur
        temp_groups = TemporaryGroupCreation.objects.filter(
            initiator_phone_number=request.user.phone_number,
            is_cancelled=False
        ).order_by("-created_at")

        results = []
        now = timezone.now()

        for tg in temp_groups:
            accepted_count = tg.validators.filter(has_accepted=True).count()
            total_validators = tg.validators.count()

        # Déterminer le statut de la demande
        if tg.expires_at and tg.expires_at < now:
            status_val = "EXPIRED"

        elif tg.validators.filter(has_accepted=False).exists():
            status_val = "REJECTED"

        elif total_validators > 0 and accepted_count == total_validators:
            status_val = "APPROVED"

        else:
            status_val = "PENDING"

            results.append({
                "id": tg.id,
                "group_name": tg.group_name,
                "quorum": tg.quorum,
                "created_at": tg.created_at,
                "expires_at": tg.expires_at,
                "approved_count": accepted_count,
                "total_validators": total_validators,
                "status": status_val,
            })

        return Response({"results": results}, status=status.HTTP_200_OK)

    def post(self, request):
        serializer = CreateGroupRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        success, reason, temp_group = create_group_request(
            initiator_phone=request.user.phone_number,
            group_name=serializer.validated_data["group_name"],
            quorum=serializer.validated_data["quorum"],
            validators=serializer.validated_data["validators"],
        )

        if not success:
            return Response(
                {
                    "success": False,
                    "message": reason
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        return Response(
            {
                "success": True,
                "temp_group_id": temp_group.id

            },
            status=status.HTTP_201_CREATED
        )

# serializer
class RespondGroupCreationAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        # Récupérer les créations de groupe en attente pour le validateur actuel
        from groups.models import TemporaryGroupValidator
        
        pending_validators = TemporaryGroupValidator.objects.filter(
            phone_number=request.user.phone_number,
            has_accepted__isnull=True  # Pas encore répondu
        ).select_related('temp_group')
        
        results = []
        for tv in pending_validators:
            temp_group = tv.temp_group
            if not temp_group.is_cancelled:
                accepted_count = temp_group.validators.filter(has_accepted=True).count()
                total_validators = temp_group.validators.count()
                
                results.append({
                    "id": temp_group.id,
                    "group_name": temp_group.group_name,
                    "initiator_phone_number": temp_group.initiator_phone_number,
                    "quorum": temp_group.quorum,
                    "created_at": temp_group.created_at,
                    "expires_at": temp_group.expires_at,
                    "approved_count": accepted_count,
                    "total_validators": total_validators,
                })
        
        return Response({"results": results}, status=status.HTTP_200_OK)

    def post(self, request):
        serializer = RespondGroupCreationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        success, message = respond_to_group_creation(
            validator_phone=request.user.phone_number,
            temp_group_id=serializer.validated_data["temp_group_id"],
            accept=serializer.validated_data["accept"],
            rejection_reason=serializer.validated_data.get("rejection_reason")
        )

        status_code = 200 if success else 400
        return Response({"message": message}, status=status_code)


class MyGroupsAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        data = get_my_groups(request.user)
        return Response(data, status=status.HTTP_200_OK)

class MyInitiatorGroupsAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        data = get_initiator_groups(request.user)
        return Response(data, status=status.HTTP_200_OK)
    
class GroupDetailAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, group_id):
        data = get_group_detail(request.user, group_id)
        return Response(data, status=status.HTTP_200_OK)
    
class RequestAddValidatorAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, group_id):
        print("DEBUG DATA:", request.data)

        serializer = AddValidatorSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            group = ValidationGroup.objects.get(id=group_id)
        except ValidationGroup.DoesNotExist:
            return Response(
                {"detail": "Groupe introuvable"},
                status=status.HTTP_404_NOT_FOUND
            )

        validator_phone = serializer.validated_data["validator_phone_number"]

        # 👤 Récupération du user à ajouter
        try:
            validator_user = User.objects.get(phone_number=validator_phone)
        except User.DoesNotExist:
            return Response(
                {"detail": "Utilisateur introuvable"},
                status=status.HTTP_400_BAD_REQUEST
            )

        # 🔐 CIN récupéré côté backend
        validator_cin = validator_user.cin

        # ⚙️ Appel règle métier
        success, message = request_add_validator(
            group=group,
            initiator_phone=request.user.phone_number,
            validator_phone=validator_phone,
            validator_cin=validator_cin
        )

        if not success:
            return Response(
                {"detail": message},
                status=status.HTTP_400_BAD_REQUEST
            )

        return Response(
            {"detail": message},
            status=status.HTTP_200_OK
        )
    print("SERIALIZER CLASS:", AddValidatorSerializer)


class RemoveValidatorAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, group_id):

        serializer = RemoveValidatorSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            group = ValidationGroup.objects.get(id=group_id)
        except ValidationGroup.DoesNotExist:
            return Response(
                {"detail": "Groupe introuvable"},
                status=status.HTTP_404_NOT_FOUND
            )

        validator_phone = serializer.validated_data["validator_phone_number"]

        success, message = request_remove_validator(
            group=group,
            initiator_phone=request.user.phone_number,
            validator_phone=validator_phone,
        )

        if not success:
            return Response(
                {"detail": message},
                status=status.HTTP_400_BAD_REQUEST
            )

        return Response(
            {"detail": message},
            status=status.HTTP_200_OK
        )

class RespondOperationAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = RespondAddValidatorSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            operation = Operation.objects.get(
                id=serializer.validated_data["operation_id"]
            )
        except Operation.DoesNotExist:
            return Response(
                {"message": "Opération introuvable"},
                status=404
            )

        operation_type = operation.operation_type

        if operation_type == OperationType.ADD_VALIDATOR:
            success, message = respond_to_add_validator_request(
                operation=operation,
                validator_phone=request.user.phone_number,
                accept=serializer.validated_data["accept"],
                rejection_reason=serializer.validated_data.get("rejection_reason")
            )

        elif operation_type == OperationType.REMOVE_VALIDATOR:
            success, message = respond_to_remove_validator_request(
                operation=operation,
                validator_phone=request.user.phone_number,
                accept=serializer.validated_data["accept"],
                rejection_reason=serializer.validated_data.get("rejection_reason")
            )

        elif operation_type == OperationType.DELETE_GROUP:
            success, message = respond_to_delete_group_request(
                operation=operation,
                validator_phone=request.user.phone_number,
                accept=serializer.validated_data["accept"],
                rejection_reason=serializer.validated_data.get("rejection_reason")
            )

        elif operation_type == OperationType.TRANSACTION:
            # Ici on pourrait avoir un serializer spécifique pour les transactions
            success, message = respond_to_transaction_request(
                operation=operation,
                validator_phone=request.user.phone_number,
                accept=serializer.validated_data["accept"],
                rejection_reason=serializer.validated_data.get("rejection_reason")
            )


        else:
            return Response(
                {"message": "Opération invalide"},
                status=400
            )
        
        

        status_code = 200 if success else 400
        return Response({"message": message}, status=status_code)

class RequestDeleteGroupAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        group_id = request.data.get("group_id")

        if not group_id:
            return Response(
                {"message": "group_id requis"},
                status=400
            )

        try:
            group = ValidationGroup.objects.get(
                id=group_id,
                is_active=True
            )
        except ValidationGroup.DoesNotExist:
            return Response(
                {"message": "Groupe introuvable ou inactif"},
                status=404
            )

        success, message = request_delete_group(
            group=group,
            initiator_phone=request.user.phone_number
        )

        return Response(
            {"message": message},
            status=200 if success else 400
        )


class MyInitiatedOperationsAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        phone = request.user.phone_number

        operations = Operation.objects.filter(
            initiator_phone_number=phone
        ).select_related("group").order_by("-created_at")

        data = []

        for op in operations:
            # Check if operation has expired
            op.check_and_expire()
            
            validations = op.validations.all()

            total = validations.count()
            approved = validations.filter(
                status=ValidationStatus.ACCEPTED
            ).count()

            data.append({
                "reference": op.reference,
                "group_name": op.group.group_name,
                "operation_type": op.operation_type,
                "status": op.status,
                "created_at": op.created_at,
                "expires_at": op.expires_at,
                "approved_count": approved,
                "total_validators": total,
            })

        # Inclure aussi les demandes de création de groupe temporaires initiées
        temp_groups = TemporaryGroupCreation.objects.filter(
            initiator_phone_number=phone
        ).order_by("-created_at")

        now = timezone.now()

        for tg in temp_groups:
            accepted_count = tg.validators.filter(has_accepted=True).count()
            total_validators = tg.validators.count()

            # Déterminer un statut simple pour l'affichage
            if tg.is_cancelled:
                tg_status = "CANCELLED"
            elif tg.expires_at and tg.expires_at < now:
                tg_status = "EXPIRED"
            elif accepted_count >= tg.quorum:
                tg_status = "APPROVED"
            else:
                tg_status = "PENDING"

            data.append({
                "reference": f"temp-group-{tg.id}",
                "group_name": tg.group_name,
                "operation_type": "GROUP_CREATION",
                "status": tg_status,
                "created_at": tg.created_at,
                "expires_at": tg.expires_at,
                "approved_count": accepted_count,
                "total_validators": total_validators,
            })

        return Response(data)
    

class CancelGroupCreationAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        temp_group_id = request.data.get("temp_group_id")
        
        try:
            temp_group = TemporaryGroupCreation.objects.get(id=temp_group_id)
        except TemporaryGroupCreation.DoesNotExist:
            return Response(
                {"detail": "Création de groupe introuvable"},
                status=status.HTTP_404_NOT_FOUND
            )
        
        # Vérifier que c'est l'initiateur
        if temp_group.initiator_phone_number != request.user.phone_number:
            return Response(
                {"detail": "Vous n'avez pas la permission d'annuler cette création"},
                status=status.HTTP_403_FORBIDDEN
            )
        
        # Vérifier que ce n'est pas déjà annulé ou approuvé
        if temp_group.is_cancelled:
            return Response(
                {"detail": "Cette création a déjà été annulée"},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        validators_accepted = temp_group.validators.filter(has_accepted=True).count()
        if validators_accepted >= temp_group.quorum:
            return Response(
                {"detail": "Cette création a atteint le quorum et ne peut plus être annulée"},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Annuler la création
        temp_group.is_cancelled = True
        temp_group.save(update_fields=["is_cancelled"])
        
        return Response(
            {"detail": "Création de groupe annulée avec succès"},
            status=status.HTTP_200_OK
        )
    
class CancelOperationAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        reference = request.data.get("reference")

        try:
            operation = Operation.objects.get(reference=reference)
        except Operation.DoesNotExist:
            return Response(
                {"detail": "Opération introuvable"},
                status=404
            )

        success, message = cancel_operation(
            operation,
            request.user.phone_number
        )

        if not success:
            return Response({"detail": message}, status=400)

        return Response({"detail": message})
    

class RequestTransactionAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, group_id):
        amount = Decimal(request.data.get("amount"))
        recipient = request.data.get("phone_number")

        group = get_object_or_404(
            ValidationGroup,
            id=group_id,
            is_active=True
        )

        success, message = request_transaction(
            group=group,
            initiator_phone=request.user.phone_number,
            recipient_phone=recipient,
            reason=request.data.get("reason"),
            amount=amount
        )

        if not success:
            return Response({"detail": message}, status=400)

        # Get the created operation
        operation = Operation.objects.filter(
            group=group,
            initiator_phone_number=request.user.phone_number,
            operation_type=OperationType.TRANSACTION,
            status=OperationStatus.PENDING
        ).latest('created_at')

        return Response({
            "reference": operation.reference
        })

class GroupBalanceAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, group_id):
        group = get_object_or_404(ValidationGroup, id=group_id, is_active=True)
        
        # Vérifier que l'utilisateur est membre du groupe
        is_member = group.memberships.filter(
            phone_number=request.user.phone_number,
            left_at__isnull=True
        ).exists()
        
        if not is_member:
            return Response(
                {"detail": "Vous n'êtes pas membre de ce groupe"},
                status=status.HTTP_403_FORBIDDEN
            )
        
        # Récupérer le compte du groupe
        account = get_object_or_404(Account, owner_group=group, owner_type="GROUP")
        
        return Response({
            "balance": str(account.balance),
            "group_name": group.group_name
        })

class GroupTransactionsAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, group_id):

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

        # 3️⃣ Récupérer transactions
        transactions = Transaction.objects.select_related("operation").filter(
            operation__group=group
        ).order_by("-operation__created_at")

        # 4️⃣ Serializer manuel (simple)
        data = []
        for tx in transactions:
            data.append({
                "reference": tx.reference,
                "amount": str(tx.amount),
                "recipient": tx.recipient_phone_number,
                "initiator": tx.operation.initiator_phone_number,
                "reason": tx.reason,
                "status": tx.operation.status,
                "created_at": tx.operation.created_at,
            })

        return Response({
            "count": len(data),
            "results": data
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


class CanCreateGroupAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        can_create, reason = gc.can_create_group(request.user.phone_number)
        return Response({
            "can_create": can_create,
            "reason": reason
        }, status=status.HTTP_200_OK)


class ValidatorSuggestionsAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        phone = request.query_params.get("phone", "").strip()

        if len(phone) < 3:
            return Response({"results": []})

        active_temporary_validator_phones = TemporaryGroupValidator.objects.filter(
            temp_group__is_cancelled=False,
            temp_group__expires_at__gt=timezone.now()
        ).values("phone_number")
        pending_add_validator_phones = Operation.objects.filter(
            operation_type=OperationType.ADD_VALIDATOR,
            status=OperationStatus.PENDING,
            expires_at__gt=timezone.now()
        ).annotate(
            validator_phone=KeyTextTransform(
                "validator_phone_number",
                "payload"
            )
        ).values("validator_phone").filter(validator_phone__isnull=False)

        users = (
            User.objects
            .filter(phone_number__startswith=phone)
            .exclude(pk=request.user.pk)
            .exclude(phone_number__in=active_temporary_validator_phones)
            .exclude(phone_number__in=pending_add_validator_phones)
            .order_by("phone_number")
        )

        results = []

        for user in users:
            allowed, reason = can_add_validator_to_temp_group(
                request.user.phone_number,  # Initiateur connecté
                user.phone_number,          # Validateur recherché
                user.cin,
                []
            )

            if not allowed:
                continue

            results.append({
                "id": user.pk,
                "full_name": user.full_name,
                "phone_number": user.phone_number,
            })

            if len(results) >= 10:
                break

        return Response({"results": results})

def get_operation_amount(operation):
    """Montant d'une opération financière (transaction ou distribution), sinon None."""
    tx = getattr(operation, "transaction", None)
    if tx is not None:
        return str(tx.amount)

    amount = (operation.payload or {}).get("amount")
    return str(amount) if amount is not None else None
    
class GroupOperationsAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, group_id):
        phone_number = request.user.phone_number

        group = get_object_or_404(
            ValidationGroup,
            id=group_id
        )

        # Vérifier les autorisations
        is_initiator = (
            group.initiator_phone_number == phone_number
        )

        is_member = GroupMembership.objects.filter(
            group=group,
            phone_number=phone_number,
            left_at__isnull=True
        ).exists()

        if not (is_initiator or is_member):
            return Response(
                {"detail": "Vous n'êtes pas autorisé à consulter cet historique."},
                status=status.HTTP_403_FORBIDDEN
            )

        # Récupérer les opérations du groupe
        operations = Operation.objects.filter(
            group=group
        ).select_related("transaction")

        # Récupérer le texte de recherche
        search = request.query_params.get("search", "").strip()

        # Filtrer par référence si une recherche est effectuée
        if search:
            operations = operations.filter(
                reference__icontains=search
            )

        operations = operations.order_by("-created_at")

        # Préparer les données
        data = [
            {
                "reference": operation.reference,
                "operation_type": operation.operation_type,
                "status": operation.status,
                "initiator_phone_number": operation.initiator_phone_number,
                "amount": get_operation_amount(operation),
                "created_at": operation.created_at,
                "expires_at": operation.expires_at,
                "completed_at": operation.completed_at,
            }
            for operation in operations
        ]

        return Response(
            {"results": data},
            status=status.HTTP_200_OK
        )

class OperationDetailAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, reference):
        phone_number = request.user.phone_number

        # 1. Récupérer l'opération
        operation = get_object_or_404(
            Operation.objects.select_related("group").prefetch_related(
                "validations"
            ),
            reference=reference
        )

        # 2. Autoriser le validateur désigné ou l'initiateur de l'opération
        user_validation = operation.validations.filter(
            validator_phone_number=phone_number
        ).first()

        is_initiator = operation.initiator_phone_number == phone_number

        if not user_validation and not is_initiator:
            return Response(
                {"detail": "Vous n'êtes pas autorisé à consulter cette demande."},
                status=status.HTTP_403_FORBIDDEN
            )

        # 3. Récupérer toutes les validations
        validations = operation.validations.all()

        accepted_count = validations.filter(
            status=ValidationStatus.ACCEPTED
        ).count()

        pending_count = validations.filter(
            status=ValidationStatus.PENDING
        ).count()

        # 4. Vérifier si l'utilisateur peut encore répondre
        is_expired = operation.expires_at <= timezone.now()

        can_respond = (
            user_validation is not None
            and operation.status == OperationStatus.PENDING
            and user_validation.status == ValidationStatus.PENDING
            and not is_expired
        )

        # 5. Préparer les validations pour le frontend
        validation_data = [
            {
                "validator_phone_number": validation.validator_phone_number,
                "status": validation.status,
                "rejection_reason": validation.rejection_reason,
                "validated_at": validation.validated_at,
            }
            for validation in validations
        ]

        # 6. Retourner le détail
        data = {
            "id": operation.id,
            "reference": operation.reference,
            "operation_type": operation.operation_type,
            "status": operation.status,

            "initiator_phone_number": operation.initiator_phone_number,

            "group": {
                "id": operation.group.id,
                "group_name": operation.group.group_name,
                "quorum": operation.group.quorum,
            },

            "payload": operation.payload or {},

            "created_at": operation.created_at,
            "expires_at": operation.expires_at,
            "completed_at": operation.completed_at,

            "payload": operation.payload or {},
            "target_validator": get_target_validator(operation),
            "target_validators": get_target_validators(operation),

            "validations": validation_data,

            "approved_count": accepted_count,
            "pending_count": pending_count,
            "total_validators": validations.count(),

            "receipt_available": (
                operation.operation_type == OperationType.TRANSACTION
                and operation.status == OperationStatus.COMPLETED
                and Transaction.objects.filter(
                    operation=operation, executed_at__isnull=False
                ).exists()
            ),

            "can_respond": can_respond,
            "my_validation_status": (
                user_validation.status if user_validation else None
            ),
        }

        return Response(data, status=status.HTTP_200_OK)

class OperationHistoryDetailAPIView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request, reference):
        phone_number = request.user.phone_number

        operation = get_object_or_404(
            Operation.objects.select_related("group").prefetch_related(
                "validations"
            ),
            reference=reference
        )

        # Vérifier si l'utilisateur est l'initiateur
        is_initiator = (
            operation.group.initiator_phone_number == phone_number
        )

        # Vérifier si l'utilisateur est un membre actif
        is_member = GroupMembership.objects.filter(
            group=operation.group,
            phone_number=phone_number,
            left_at__isnull=True
        ).exists()

        # L'initiateur OU un membre actif peut consulter l'opération
        if not (is_initiator or is_member):
            return Response(
                {"detail": "Vous n'êtes pas autorisé à consulter cette opération."},
                status=status.HTTP_403_FORBIDDEN
            )

        # Récupérer les validations
        validations = operation.validations.all()

        accepted_count = validations.filter(
            status=ValidationStatus.ACCEPTED
        ).count()

        pending_count = validations.filter(
            status=ValidationStatus.PENDING
        ).count()

        validation_data = [
            {
                "validator_phone_number": validation.validator_phone_number,
                "status": validation.status,
                "rejection_reason": validation.rejection_reason,
                "validated_at": validation.validated_at,
            }
            for validation in validations
        ]

        data = {
            "reference": operation.reference,
            "operation_type": operation.operation_type,
            "status": operation.status,
            "initiator_phone_number": operation.initiator_phone_number,
            "group": {
                "id": operation.group.id,
                "group_name": operation.group.group_name,
                "quorum": operation.group.quorum,
            },
            "payload": operation.payload or {},
            "target_validator": get_target_validator(operation),
            "target_validators": get_target_validators(operation),
            "created_at": operation.created_at,
            "expires_at": operation.expires_at,
            "completed_at": operation.completed_at,
            "validations": validation_data,
            "approved_count": accepted_count,
            "pending_count": pending_count,
            "total_validators": validations.count(),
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

class OperationReceiptAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, reference):
        phone = request.user.phone_number

        operation = get_object_or_404(
            Operation.objects.select_related("group"),
            reference=reference,
        )

        if operation.operation_type != OperationType.TRANSACTION:
            return Response(
                {"detail": "Aucun justificatif pour ce type d'opération."},
                status=status.HTTP_404_NOT_FOUND,
            )

        # Droits : initiateur, membre actif, ou validateur désigné sur l'opération
        is_initiator = operation.initiator_phone_number == phone
        is_member = GroupMembership.objects.filter(
            group=operation.group, phone_number=phone, left_at__isnull=True
        ).exists()
        is_validator = operation.validations.filter(
            validator_phone_number=phone
        ).exists()

        if not (is_initiator or is_member or is_validator):
            return Response(
                {"detail": "Vous n'êtes pas autorisé à consulter ce justificatif."},
                status=status.HTTP_403_FORBIDDEN,
            )

        tx = get_object_or_404(Transaction, operation=operation)

        # Un justificatif n'existe que si l'argent a réellement bougé
        executed = (
            operation.status == OperationStatus.COMPLETED
            and tx.executed_at is not None
            and tx.debited_account_id is not None
            and tx.credited_account_id is not None
        )
        if not executed:
            return Response(
                {"detail": "Cette transaction n'a pas été exécutée."},
                status=status.HTTP_409_CONFLICT,
            )

        # Transactions exécutées avant l'existence des justificatifs
        if not tx.receipt_pdf:
            tx = generate_receipt(tx.pk)
            if tx is None:
                return Response(
                    {"detail": "Impossible de générer le justificatif pour le moment."},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )

        return FileResponse(
            tx.receipt_pdf.open("rb"),
            content_type="application/pdf",
            as_attachment=True,
            filename=f"justificatif-{tx.reference}.pdf",
        )

class RequestGroupDistributionAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, group_id):

        # 1. Récupération du groupe
        try:
            group = ValidationGroup.objects.get(id=group_id)
        except ValidationGroup.DoesNotExist:
            return Response(
                {"detail": "Groupe introuvable"},
                status=status.HTTP_404_NOT_FOUND
            )

        # 2. Appel de la règle métier
        success, message = request_group_distribution(
            group=group,
            initiator_phone=request.user.phone_number
        )

        # 3. Gestion des erreurs
        if not success:
            return Response(
                {"detail": message},
                status=status.HTTP_400_BAD_REQUEST
            )

        # 4. Réponse positive
        return Response(
            {"detail": message},
            status=status.HTTP_200_OK
        )


class RespondToGroupDistributionAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, reference):

        # 1. Validation des données
        serializer = RespondToGroupDistributionSerializer(
            data=request.data
        )
        serializer.is_valid(raise_exception=True)

        # 2. Récupération de l'opération
        try:
            operation = Operation.objects.get(
                reference=reference
            )
        except Operation.DoesNotExist:
            return Response(
                {"detail": "Opération introuvable"},
                status=status.HTTP_404_NOT_FOUND
            )

        # 3. Récupération des informations
        accept = serializer.validated_data["accept"]
        rejection_reason = serializer.validated_data.get(
            "rejection_reason"
        )

        # 4. Appel de la règle métier
        success, message = respond_to_group_distribution(
            operation=operation,
            validator_phone=request.user.phone_number,
            accept=accept,
            rejection_reason=rejection_reason
        )

        # 5. Gestion du résultat
        if not success:
            return Response(
                {"detail": message},
                status=status.HTTP_400_BAD_REQUEST
            )

        return Response(
            {"detail": message},
            status=status.HTTP_200_OK
        )

def get_target_validator(operation):
    """Validateur concerné par une opération d'ajout ou de suppression."""
    if operation.operation_type not in (
        OperationType.ADD_VALIDATOR,
        OperationType.REMOVE_VALIDATOR,
    ):
        return None

    payload = operation.payload or {}
    phone = (
        payload.get("validator_phone_number")
        or payload.get("validator_phone_to_remove")
    )
    if not phone:
        return None

    user = User.objects.filter(phone_number=phone).only("full_name").first()

    return {
        "phone_number": phone,
        "full_name": user.full_name if user else None,
        "action": (
            "ADD"
            if operation.operation_type == OperationType.ADD_VALIDATOR
            else "REMOVE"
        ),
    }


def get_target_validators(operation):
    """Liste du validateur concerné, prête à être consommée par le mobile."""
    target = get_target_validator(operation)
    return [target] if target is not None else []

class SecurityAlertListAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        alerts = get_security_alerts(request.user)
    
        data = [
            {
                "id": alert.id,
                "group_id": alert.group.id,
                "group_name": alert.group.group_name,
                "operation_reference": (
                    alert.operation.reference
                    if alert.operation else None
                ),
                "alert_type": alert.alert_type,
                "severity": alert.severity,
                "title": alert.title,
                "description": alert.description,
                "details": alert.details,
                "status": alert.status,
                "created_at": alert.created_at,
            }
            for alert in alerts
        ]

        return Response(
            {
                "count": len(data),
                "results": data
            },
            status=status.HTTP_200_OK
        )

class SecurityAlertDetailAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, alert_id):
        alert = get_security_alert_detail(
            user=request.user,
            alert_id=alert_id
        )

        if not alert:
            return Response(
                {"detail": "Alerte introuvable."},
                status=status.HTTP_404_NOT_FOUND
            )

        data = {
            "id": alert.id,
            "group_id": alert.group.id,
            "group_name": alert.group.group_name,
            "operation_reference": (
                alert.operation.reference
                if alert.operation else None
            ),
            "alert_type": alert.alert_type,
            "severity": alert.severity,
            "title": alert.title,
            "description": alert.description,
            "details": alert.details,
            "status": alert.status,
            "created_at": alert.created_at,
            "reviewed_at": alert.reviewed_at,
        }

        return Response(data, status=status.HTTP_200_OK)

class SecurityAlertMarkReadAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, alert_id):
        alert = get_security_alert_detail(
            user=request.user,
            alert_id=alert_id
        )

        if not alert:
            return Response(
                {"detail": "Alerte introuvable."},
                status=status.HTTP_404_NOT_FOUND
            )

        if alert.status == SecurityAlert.Status.OPEN:
            alert.status = SecurityAlert.Status.REVIEWED
            alert.reviewed_at = timezone.now()
            alert.save(update_fields=["status", "reviewed_at"])

        return Response({"detail": "Alerte marquée comme lue."})