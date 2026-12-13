from django.urls import path
from groups.view import *
from groups.views.group_creation import *
from groups.views.groups import *
from groups.views.validators import *
from groups.views.operations import *
from groups.views.transactions import *
from groups.views.statistics import *
from groups.views.distribution import *
from groups.views.securityAlert import *

urlpatterns = [
    path("groups/create-request/", CreateGroupRequestAPIView.as_view()),
    path("groups/creation/pending/", RespondGroupCreationAPIView.as_view()),
    path("groups/creation/respond/", RespondGroupCreationAPIView.as_view()),
    path("groups/creation/cancel/", CancelGroupCreationAPIView.as_view()),
    path("groups/my-groups/", MyGroupsAPIView.as_view()),
    path("groups/my-initiator-groups/", MyInitiatorGroupsAPIView.as_view()),
    path("groups/<int:group_id>/", GroupDetailAPIView.as_view()), 
    path("groups/<int:group_id>/validator/add/", RequestAddValidatorAPIView.as_view()),
    # path("operations/add-validator/respond/", RespondAddValidatorAPIView.as_view()),
    path("operations/respond/", RespondOperationAPIView.as_view()),
    path("operations/initiated/", MyInitiatedOperationsAPIView.as_view()),
    path("operations/cancel/", CancelOperationAPIView.as_view()),
    path("operations/history/<str:reference>/",OperationHistoryDetailAPIView.as_view(),name="operation-history-detail"),
    path("groups/<int:group_id>/distribution/request/",RequestGroupDistributionAPIView.as_view()),
    path("operations/<str:reference>/distribution/respond/",RespondToGroupDistributionAPIView.as_view()),
    path("security-alerts/",SecurityAlertListAPIView.as_view(),name="security-alert-list"),
    path("security-alerts/<int:alert_id>/read/", SecurityAlertMarkReadAPIView.as_view(), name="security-alert-mark-read"),

    path("security-alerts/<int:alert_id>/",SecurityAlertDetailAPIView.as_view(),name="security-alert-detail"),

    path("operations/<str:reference>/", OperationDetailAPIView.as_view(), name="operation-detail"),
    path("operations/<str:reference>/receipt/", OperationReceiptAPIView.as_view(), name="operation-receipt"),
    path("groups/<int:group_id>/remove-validator/",RemoveValidatorAPIView.as_view(),name="remove-validator"),
    path("groups/<int:group_id>/operationsHistory/",GroupOperationsAPIView.as_view()),
    path("groups/delete/request/",RequestDeleteGroupAPIView.as_view()),
    path("groups/<int:group_id>/transactions/request/", RequestTransactionAPIView.as_view(), name="request-transaction"),
    path("groups/<int:group_id>/balance/", GroupBalanceAPIView.as_view(), name="group-balance"),
    path("groups/<int:group_id>/transactions/history/",GroupTransactionsAPIView.as_view()),
    path("groups/<int:group_id>/transactions/stats/", GroupTransactionsStatsAPIView.as_view()),
    path(
    "groups/<int:group_id>/statistics/",GroupStatisticsAPIView.as_view(),name="group-statistics"),
    path("groups/<int:group_id>/operations-statistics/",GroupOperationStatisticsAPIView.as_view(),name="group-operations-statistics"),

    # path("groups/<int:group_id>/transactions/<int:transaction_id>/", TransactionDetailAPIView.as_view()),
    path("groups/can-create/", CanCreateGroupAPIView.as_view(), name="can-create-group"),
    path("groups/validator-suggestions/", ValidatorSuggestionsAPIView.as_view(), name="validator-suggestions"),


]
