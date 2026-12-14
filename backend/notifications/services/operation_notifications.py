from notifications.mapping import OPERATION_NOTIFICATION_MAP
from notifications.services.notification_service import notify
from groups.models import *
from notifications.constants import OperationEvent
from notifications.services.recipients import initiator_only, validators_only
from core.models import User


from notifications.mapping import OPERATION_NOTIFICATION_MAP
from notifications.models import Notification, NotificationActionType, NotificationSourceType
from notifications.services.notification_service import notify
from notifications.constants import OperationEvent
# 

def _build_payload(source) -> dict | None:
    """Données de navigation embarquées dans la notification."""
    if isinstance(source, Operation):
        return {
            "operation_reference": source.reference,
            "operation_id": source.id,
            "group_id": source.group_id,
        }
    if isinstance(source, TemporaryGroupCreation):
        return {"temp_group_id": source.id}
    if isinstance(source, ValidationGroup):
        return {"group_id": source.id}
    return None


def _build_action(source, actionable: bool) -> tuple[bool, str]:
    if actionable and isinstance(source, Operation):
        return True, NotificationActionType.VALIDATE_OPERATION
    if actionable and isinstance(source, TemporaryGroupCreation):
        return True, NotificationActionType.VALIDATE_GROUP_CREATION
    return False, NotificationActionType.NONE

def notify_operation_status(
    *,
    source : TemporaryGroupCreation | Operation | ValidationGroup,
    event: OperationEvent,
    actor_phone: str | None = None,
):
    

    print("EVENT RECU:", event)
    print("TYPE EVENT:", type(event))
    print("MAPPING KEYS:", OPERATION_NOTIFICATION_MAP.keys())

    """
    Envoie les notifications selon l'événement et le mapping.
    Aucune logique métier ici.
    """

    config = OPERATION_NOTIFICATION_MAP.get(event)
    if not config:
        return

    source_type = config["source_type"]

    print("SOURCE_TYPE:", source_type)
    print("IS OPERATION?", source_type == NotificationSourceType.OPERATION)
    recipients = set()


    group = None

    if source_type == NotificationSourceType.TEMP_GROUP_CREATION:
        group = None  # pas encore de groupe

    elif source_type == NotificationSourceType.OPERATION:
        group = getattr(source, "group", None)

    elif source_type == NotificationSourceType.GROUP:
        group = source

    # =========================
    # 👥 Détermination des destinataires
    # =========================
    print("GROUP:", group)

    if group:
        print("VALIDATORS:", list(
            GroupMembership.objects.filter(
                group=group,
                role=GroupRole.VALIDATOR,
                left_at__isnull=True
            ).values_list("phone_number", flat=True)
        ))


    for target in config["recipients"]:

        if target == "initiator":
            recipients.add(source.initiator_phone_number)

        elif target == "validators":

            if source_type == NotificationSourceType.TEMP_GROUP_CREATION:
                phones = source.validators.values_list(
                    "phone_number", flat=True
                )
                recipients.update(phones)

            elif group:
                phones = GroupMembership.objects.filter(
                    group=group,
                    role=GroupRole.VALIDATOR,
                    left_at__isnull=True,
                    is_active=True
                ).values_list("phone_number", flat=True)
                recipients.update(phones)

        elif target == "validator":
            if actor_phone:
                recipients.add(actor_phone)

    # =========================
    # Contexte du message
    # =========================

    # Extract group_name from different source types
    if hasattr(source, 'group_name'):
        group_name = source.group_name
    elif hasattr(source, 'group'):
        group_name = getattr(source.group, 'group_name', None)
    else:
        group_name = None

    full_name = None
    if actor_phone:
        full_name = User.objects.filter(
            phone_number=actor_phone
        ).values_list("full_name", flat=True).first()

    context = {
        "group_name": group_name,
        "validator_phone": actor_phone,
        "full_name": full_name or actor_phone,
    }

    # si la source est une opération et contient un payload JSON, on expose
    # ses clés pour permettre un message plus riche (montant, destinataire...)
    if hasattr(source, "payload") and isinstance(source.payload, dict):
        context.update(source.payload)


    actionable = config.get("actionable", False)

    # Une notification qui attend une réponse ne doit aller qu'aux validateurs
    # réellement désignés sur l'opération (ex. le validateur à supprimer est exclu).
    if actionable and isinstance(source, Operation):
        designated = set(
            source.validations.values_list("validator_phone_number", flat=True)
        )
        recipients &= designated


    # =========================
    # 🔔 Création des notifications
    # =========================
    # Notification.source_reference = f"{source_type.lower()}-{source.id}"
    source_reference = f"{source_type.lower()}-{source.id}"

    print("RECIPIENTS FINAL:", recipients)
    payload = _build_payload(source)
    action_required, action_type = _build_action(source, actionable)

    for phone in recipients:
        Notification.objects.create(
            recipient_phone_number=phone,
            title=config["title"],
            message=config["message"].format(**context),
            source_type=source_type,
            source_reference=source_reference,
            payload=payload,
            action_required=action_required,
            action_type=action_type,
        )


# payload