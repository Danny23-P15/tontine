from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated

from groups.models import Account, ValidationGroup
from groups.services.group_detail import get_group_detail
from groups.services.initiator_groups import get_initiator_groups
from groups.services.my_groups import get_my_groups
from rest_framework.response import Response
from rest_framework import status
from django.shortcuts import get_object_or_404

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
    