from django.test import TestCase
from django.utils import timezone
from datetime import timedelta

from core.models import User
from groups.models import Operation, OperationType, ValidationGroup
from notifications.constants import OperationEvent
from notifications.models import Notification
from notifications.services.operation_notifications import notify_operation_status


class OperationValidatorNotificationTests(TestCase):
    def setUp(self):
        self.initiator = User.objects.create_user(
            phone_number="0340000001",
            cin="INIT-1",
            full_name="Initiateur Test",
        )
        self.validator = User.objects.create_user(
            phone_number="0340000002",
            cin="VAL-1",
            full_name="Rabe Hery",
        )
        self.group = ValidationGroup.objects.create(
            group_name="Groupe Test",
            initiator_phone_number=self.initiator.phone_number,
            quorum=1,
            is_active=True,
        )

    def _create_operation(self):
        return Operation.objects.create(
            group=self.group,
            initiator_phone_number=self.initiator.phone_number,
            operation_type=OperationType.ADD_VALIDATOR,
            reference="OP-NOTIFICATION-NAME",
            payload={
                "validator_phone_number": self.validator.phone_number,
            },
            status="COMPLETED",
            expires_at=timezone.now() + timedelta(days=1),
        )

    def test_added_validator_notification_starts_with_full_name(self):
        operation = self._create_operation()

        notify_operation_status(
            source=operation,
            event=OperationEvent.VALIDATOR_ADDED,
            actor_phone=self.validator.phone_number,
        )

        notification = Notification.objects.get()
        self.assertEqual(
            notification.message,
            "Rabe Hery (0340000002) a été ajouté au groupe Groupe Test.",
        )

    def test_removed_validator_notification_starts_with_full_name(self):
        operation = self._create_operation()

        notify_operation_status(
            source=operation,
            event=OperationEvent.VALIDATOR_REMOVED,
            actor_phone=self.validator.phone_number,
        )

        notification = Notification.objects.get()
        self.assertEqual(
            notification.message,
            "Rabe Hery (0340000002) a été supprimé du groupe Groupe Test.",
        )
