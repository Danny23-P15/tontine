from rest_framework.views import APIView, Response
from rest_framework.permissions import IsAuthenticated

from groups.models import Operation, OperationStatus, OperationStatus, OperationType, TemporaryGroupValidator
from groups.serializers import AddValidatorSerializer, RemoveValidatorSerializer
from groups.services.group_rules import can_add_validator_to_temp_group
from groups.services.operation_service import request_add_validator, request_remove_validator
from groups.models import ValidationGroup
from core.models import User
from rest_framework import status
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.db.models.fields.json import KeyTextTransform


class RequestAddValidatorAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, group_id):
        print("DEBUG DATA:", request.data)

        serializer = AddValidatorSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            print("DEBUG GROUP ID:", group_id)
            print(
                "DEBUG GROUPS:",
                list(ValidationGroup.objects.values_list("id", flat=True))
            )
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
