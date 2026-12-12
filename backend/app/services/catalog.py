"""Static catalogue of household service categories.

Intervals are conservative, commonly cited maintenance rhythms for Indian
households. They are guidance only and are presented to users as suggestions.
"""

from typing import Dict, List, Optional, TypedDict


class Category(TypedDict):
    key: str
    label: str
    group: str
    interval_months: Optional[int]
    interval_note: str
    prep_checklist: List[str]
    questions: List[str]


CATEGORIES: List[Category] = [
    {
        "key": "ac_service",
        "label": "AC service & repair",
        "group": "Appliances",
        "interval_months": 6,
        "interval_note": "Typically serviced before summer and after the monsoon.",
        "prep_checklist": [
            "Note the AC brand, type (split/window) and tonnage",
            "Clear 1–2 metres of space below the indoor unit",
            "Make sure the outdoor unit is reachable",
            "Note symptoms: weak cooling, water leakage, noise or smell",
        ],
        "questions": [
            "Is a jet/wet service or a dry service recommended this time?",
            "Does the gas pressure need checking, and how will it be measured?",
            "What is covered by the service warranty, and for how long?",
        ],
    },
    {
        "key": "water_purifier",
        "label": "Water purifier (RO) service",
        "group": "Appliances",
        "interval_months": 6,
        "interval_note": "Filters and membranes are usually checked every 3–6 months depending on water quality.",
        "prep_checklist": [
            "Note the purifier brand and model",
            "Note when filters were last replaced",
            "Note changes in taste, flow rate or TDS",
        ],
        "questions": [
            "Which filters actually need replacing today, and why?",
            "Are the replacement parts genuine, and is there a parts warranty?",
            "What TDS reading do you measure before and after?",
        ],
    },
    {
        "key": "geyser",
        "label": "Geyser & water heater",
        "group": "Appliances",
        "interval_months": 12,
        "interval_note": "Descaling and thermostat/anode checks are typically done once a year before winter.",
        "prep_checklist": [
            "Note geyser type (instant/storage), capacity (litres) and brand",
            "Switch off power to the geyser before inspection",
            "Note symptoms: slow heating, tripping MCB, or leaking",
        ],
        "questions": [
            "Does the heating element or magnesium anode need descaling or replacement?",
            "Are the thermostat and thermal cut-out working safely?",
        ],
    },
    {
        "key": "appliance_repair",
        "label": "Appliance repair",
        "group": "Appliances",
        "interval_months": 12,
        "interval_note": "Washing machines, refrigerators and microwaves benefit from a yearly check.",
        "prep_checklist": [
            "Note the appliance brand, model and approximate age",
            "Check whether it is still under manufacturer warranty",
            "Write down any error codes shown on the display",
        ],
        "questions": [
            "Is the fault diagnosed before any parts are replaced?",
            "Is repair worth it compared with the appliance's age?",
            "What warranty applies to the repair and parts?",
        ],
    },
    {
        "key": "home_cleaning",
        "label": "Full home deep cleaning",
        "group": "Cleaning",
        "interval_months": 6,
        "interval_note": "Many households deep-clean twice a year, often before festivals.",
        "prep_checklist": [
            "Decide which rooms and areas are in scope",
            "Store valuables and fragile items away",
            "Ensure water and electricity are available throughout",
        ],
        "questions": [
            "Which chemicals are used, and are they safe for children and pets?",
            "Is cleaning inside cabinets, fans and windows included?",
            "How long will the job take and how many people will come?",
        ],
    },
    {
        "key": "bathroom_cleaning",
        "label": "Bathroom deep cleaning",
        "group": "Cleaning",
        "interval_months": 3,
        "interval_note": "Hard-water stains and grout build-up are usually tackled every few months.",
        "prep_checklist": ["Remove toiletries and personal items", "Note any stubborn stains or mould spots"],
        "questions": ["Are acid-based cleaners used, and are they safe for my tiles and fittings?"],
    },
    {
        "key": "kitchen_cleaning",
        "label": "Kitchen & chimney cleaning",
        "group": "Cleaning",
        "interval_months": 6,
        "interval_note": "Chimney filters and kitchen grease are commonly cleaned every 6 months.",
        "prep_checklist": ["Empty countertops and the area under the sink", "Note the chimney brand and filter type"],
        "questions": ["Is chimney filter cleaning or replacement included?", "Will cabinet interiors be cleaned?"],
    },
    {
        "key": "sofa_carpet_cleaning",
        "label": "Sofa & carpet cleaning",
        "group": "Cleaning",
        "interval_months": 6,
        "interval_note": "Upholstery is often shampooed once or twice a year.",
        "prep_checklist": ["Note fabric type (leather, fabric, velvet)", "Identify stains and what caused them"],
        "questions": ["How long will the furniture take to dry?", "Is the method safe for this fabric?"],
    },
    {
        "key": "water_tank_cleaning",
        "label": "Water tank cleaning",
        "group": "Cleaning",
        "interval_months": 6,
        "interval_note": "Overhead and underground tanks are commonly cleaned every 6 months.",
        "prep_checklist": ["Note tank capacity and location", "Plan for a few hours without stored water"],
        "questions": ["Is the tank disinfected after cleaning?", "How is sludge disposed of?"],
    },
    {
        "key": "pest_control",
        "label": "Pest control",
        "group": "Protection",
        "interval_months": 3,
        "interval_note": "General pest control is often repeated quarterly; termite treatment less often.",
        "prep_checklist": [
            "Note which pests you have seen and where",
            "Plan to keep food, children and pets away during treatment",
            "Empty kitchen cabinets if a gel or spray treatment is planned",
        ],
        "questions": [
            "Which chemicals are used, and how long should we stay out?",
            "Is a follow-up visit included?",
            "Is the treatment odourless and safe for pets?",
        ],
    },
    {
        "key": "plumbing",
        "label": "Plumbing",
        "group": "Repairs",
        "interval_months": None,
        "interval_note": "Usually on demand; an annual leak check can prevent seepage.",
        "prep_checklist": ["Locate the main water valve", "Take photos of the leak or fitting", "Note how long the issue has existed"],
        "questions": ["Is the fix a part replacement or a repair?", "Are parts included in the quote?"],
    },
    {
        "key": "electrical",
        "label": "Electrical",
        "group": "Repairs",
        "interval_months": 12,
        "interval_note": "A yearly safety check of wiring, MCBs and earthing is good practice.",
        "prep_checklist": ["Know where the MCB / distribution board is", "List switches, sockets or fixtures with issues"],
        "questions": ["Is the earthing checked?", "Will the electrician test the MCB / RCCB?"],
    },
    {
        "key": "carpentry",
        "label": "Carpentry",
        "group": "Repairs",
        "interval_months": None,
        "interval_note": "Usually on demand.",
        "prep_checklist": ["Measure the item to be repaired or installed", "Take photos of hinges, channels or damage"],
        "questions": ["Will you bring the hardware, or should I buy it?"],
    },
    {
        "key": "painting",
        "label": "Painting & waterproofing",
        "group": "Improvement",
        "interval_months": 48,
        "interval_note": "Interior repainting is often done every 4–5 years; check for seepage after monsoons.",
        "prep_checklist": ["Decide which rooms and colours", "Note any damp or seepage patches", "Plan furniture moving"],
        "questions": ["Is putty / primer included?", "Which paint brand and finish is quoted?", "How long will it take?"],
    },
    {
        "key": "other",
        "label": "Other home service",
        "group": "Other",
        "interval_months": None,
        "interval_note": "",
        "prep_checklist": ["Describe the task clearly", "Take photos of the area involved"],
        "questions": ["What exactly is included in the price?"],
    },
]

CATEGORY_MAP: Dict[str, Category] = {c["key"]: c for c in CATEGORIES}
CATEGORY_KEYS = list(CATEGORY_MAP.keys())

PROVIDER_TYPES = {
    "urban_company": "Urban Company",
    "local_provider": "Local provider",
    "brand_service": "Brand / manufacturer service",
    "self": "Did it myself",
    "other": "Other",
}

RECURRENCE_MONTHS = {"none": 0, "monthly": 1, "quarterly": 3, "half_yearly": 6, "yearly": 12}

HOME_TYPES = {
    "apartment": "Apartment",
    "independent_house": "Independent house",
    "villa": "Villa",
    "other": "Other",
}


def label_for(category: str) -> str:
    return CATEGORY_MAP.get(category, CATEGORY_MAP["other"])["label"]


def recurrence_for_interval(months: Optional[int]) -> str:
    if not months:
        return "none"
    for key, value in RECURRENCE_MONTHS.items():
        if value == months:
            return key
    return "yearly" if months >= 12 else "half_yearly"
