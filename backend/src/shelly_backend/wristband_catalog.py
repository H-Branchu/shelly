"""Everything you can buy at Beach Please, in one place.

Categories come from here (never from guessing product names). Prices are in bani
(100 bani = 1 leu), realistic for a Romanian festival.
"""

from dataclasses import dataclass

CATEGORIES = ("water", "soft_drink", "energy_drink", "alcohol", "food", "merch", "other")


@dataclass(frozen=True)
class Product:
    id: str
    name_en: str
    name_ro: str
    emoji: str
    price: int  # bani
    category: str
    volume_ml: int = 0  # drinks only
    alcohol_units: float = 0.0  # 1 unit = 10 g of pure alcohol


@dataclass(frozen=True)
class Stand:
    name: str
    zone: str


CATALOG: list[Product] = [
    # water
    Product("water", "Still water 500 ml", "Apă plată 500 ml", "💧", 1200, "water", 500),
    Product("sparkling", "Sparkling water 500 ml", "Apă minerală 500 ml", "🫧", 1200, "water", 500),
    # soft drinks
    Product("cola", "Cola 330 ml", "Cola 330 ml", "🥤", 1500, "soft_drink", 330),
    Product("lemonade", "Lemonade 400 ml", "Limonadă 400 ml", "🍋", 2200, "soft_drink", 400),
    Product("icetea", "Iced tea 500 ml", "Ice tea 500 ml", "🧋", 1500, "soft_drink", 500),
    # caffeinated: energy drinks and coffee
    Product("energy", "Energy drink 250 ml", "Energizant 250 ml", "⚡", 1800, "energy_drink", 250),
    Product("coffee", "Coffee", "Cafea", "☕", 1500, "energy_drink", 150),
    # alcohol
    Product("beer", "Beer 400 ml", "Bere 400 ml", "🍺", 2000, "alcohol", 400, 1.6),
    Product("cider", "Cider 330 ml", "Cidru 330 ml", "🍏", 2000, "alcohol", 330, 1.2),
    Product("wine", "Wine 150 ml", "Vin 150 ml", "🍷", 2500, "alcohol", 150, 1.4),
    Product("cocktail", "Cocktail", "Cocktail", "🍹", 4000, "alcohol", 250, 2.0),
    Product("shot", "Shot 40 ml", "Shot 40 ml", "🥃", 2500, "alcohol", 40, 1.3),
    # food
    Product("burger", "Burger", "Burger", "🍔", 4500, "food"),
    Product("shaorma", "Shawarma", "Shaorma", "🌯", 3500, "food"),
    Product("pizza", "Pizza slice", "Felie de pizza", "🍕", 2500, "food"),
    Product("langos", "Langos", "Langoș", "🫓", 2500, "food"),
    Product("fries", "Fries", "Cartofi prăjiți", "🍟", 2000, "food"),
    Product("corn", "Corn on the cob", "Porumb fiert", "🌽", 1500, "food"),
    Product("icecream", "Ice cream", "Înghețată", "🍦", 1500, "food"),
    # merch
    Product("tshirt", "Festival T-shirt", "Tricou festival", "👕", 12000, "merch"),
    Product("hat", "Bucket hat", "Pălărie de soare", "👒", 8000, "merch"),
    # other
    Product("sunscreen", "Sunscreen", "Cremă de soare", "🧴", 4000, "other"),
    Product("charge", "Phone charging", "Încărcare telefon", "🔋", 2000, "other"),
]
PRODUCTS = {p.id: p for p in CATALOG}

STANDS = [
    Stand("Main Stage Bar", "Main Stage"),
    Stand("Beach Bar", "Beach"),
    Stand("Chill Zone Bar", "Chill Zone"),
    Stand("Food Court", "Food Court"),
    Stand("Merch Tent", "Entrance"),
    Stand("Camping Shop", "Camping"),
]
STANDS_BY_NAME = {s.name: s for s in STANDS}


def stand_for(product: Product) -> Stand:
    """A sensible default stand for a product."""
    if product.category == "food":
        return STANDS_BY_NAME["Food Court"]
    if product.category == "merch":
        return STANDS_BY_NAME["Merch Tent"]
    if product.category == "other":
        return STANDS_BY_NAME["Camping Shop"]
    return STANDS_BY_NAME["Main Stage Bar"]


assert all(p.category in CATEGORIES for p in CATALOG)
