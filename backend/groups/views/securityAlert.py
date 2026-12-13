from rest_framework.views import APIView, Response
from rest_framework.permissions import IsAuthenticated

from groups.models import SecurityAlert
from groups.services.security_detection import get_security_alerts
from groups.services.security_detection import get_security_alert_detail
from rest_framework import status
from django.utils import timezone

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
