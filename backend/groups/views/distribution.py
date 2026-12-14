from rest_framework.views import APIView, Response
from rest_framework.permissions import IsAuthenticated
from groups.serializers import RespondToGroupDistributionSerializer
from groups.services.distribution import respond_to_group_distribution, request_group_distribution
from groups.models import ValidationGroup
from rest_framework import status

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

    