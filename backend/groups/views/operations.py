from rest_framework.views import APIView, Response
from rest_framework.permissions import IsAuthenticated
from django.utils import timezone
from groups.models import GroupMembership, Operation, OperationStatus, OperationType, TemporaryGroupCreation, Transaction, ValidationGroup, ValidationStatus
from groups.serializers import RespondAddValidatorSerializer
from groups.services.operation_service import cancel_operation, request_delete_group
from groups.services.operation_service import request_delete_group
from groups.services.operation_validation import respond_to_add_validator_request, respond_to_delete_group_request, respond_to_remove_validator_request, respond_to_transaction_request
from rest_framework import status
from django.shortcuts import get_object_or_404
from django.db.models import Q
from core.models import User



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

def get_operation_amount(operation):
    """Montant d'une opération financière (transaction ou distribution), sinon None."""
    tx = getattr(operation, "transaction", None)
    if tx is not None:
        return str(tx.amount)

    amount = (operation.payload or {}).get("amount")
    return str(amount) if amount is not None else None
    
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

