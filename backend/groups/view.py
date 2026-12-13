import calendar
# User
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
# KeyTextTransform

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






    