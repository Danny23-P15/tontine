from rest_framework.views import APIView, Response
from rest_framework.permissions import IsAuthenticated
from decimal import Decimal
from django.shortcuts import get_object_or_404

from groups.services.receipt_service import generate_receipt
from validation.models import ValidationGroup

from groups.models import GroupMembership, Operation, OperationStatus, OperationType, Transaction
from groups.services.operation_service import request_transaction
from rest_framework import status
from django.http import FileResponse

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
