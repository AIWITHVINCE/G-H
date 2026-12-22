from enum import StrEnum

MAX_MONEY_CENTAVOS = 2_147_483_647


class Fulfillment(StrEnum):
    PICKUP = "PICKUP"
    DELIVERY = "DELIVERY"


class OrderStatus(StrEnum):
    PLACED = "PLACED"
    NOTICED = "NOTICED"
    PROCESSING = "PROCESSING"
    READY = "READY"
    RECEIVED = "RECEIVED"
    CANCELLED = "CANCELLED"


class ExpenseCategory(StrEnum):
    MAINTENANCE = "Maintenance"
    WATER_REFILLING_STATION = "Water Refilling Station"
    ELECTRICITY = "Electricity"
    SUPPLIES = "Supplies"
    OTHER = "Other"
