"""Countries the search service can favour. The model proposes one; only this list is sent."""

from __future__ import annotations

import re

# https://docs.tavily.com/documentation/api-reference/endpoint/search ("country")
_NAMES = """
afghanistan, albania, algeria, andorra, angola, argentina, armenia, australia, austria,
azerbaijan, bahamas, bahrain, bangladesh, barbados, belarus, belgium, belize, benin, bhutan,
bolivia, bosnia and herzegovina, botswana, brazil, brunei, bulgaria, burkina faso, burundi,
cambodia, cameroon, canada, cape verde, central african republic, chad, chile, china, colombia,
comoros, congo, costa rica, croatia, cuba, cyprus, czech republic, denmark, djibouti,
dominican republic, ecuador, egypt, el salvador, equatorial guinea, eritrea, estonia, ethiopia,
fiji, finland, france, gabon, gambia, georgia, germany, ghana, greece, guatemala, guinea, haiti,
honduras, hungary, iceland, india, indonesia, iran, iraq, ireland, israel, italy, jamaica, japan,
jordan, kazakhstan, kenya, kuwait, kyrgyzstan, latvia, lebanon, lesotho, liberia, libya,
liechtenstein, lithuania, luxembourg, madagascar, malawi, malaysia, maldives, mali, malta,
mauritania, mauritius, mexico, moldova, monaco, mongolia, montenegro, morocco, mozambique,
myanmar, namibia, nepal, netherlands, new zealand, nicaragua, niger, nigeria, north korea,
north macedonia, norway, oman, pakistan, panama, papua new guinea, paraguay, peru, philippines,
poland, portugal, qatar, romania, russia, rwanda, saudi arabia, senegal, serbia, singapore,
slovakia, slovenia, somalia, south africa, south korea, south sudan, spain, sri lanka, sudan,
sweden, switzerland, syria, taiwan, tajikistan, tanzania, thailand, togo, trinidad and tobago,
tunisia, turkey, turkmenistan, uganda, ukraine, united arab emirates, united kingdom,
united states, uruguay, uzbekistan, venezuela, vietnam, yemen, zambia, zimbabwe
"""
SEARCH_COUNTRIES = frozenset(" ".join(name.split()) for name in re.split(",", _NAMES))

# Where each government publishes, for the countries whose ending the planner may forget.
GOVERNMENT_SITES = {
    "australia": "gov.au", "bangladesh": "gov.bd", "brazil": "gov.br", "canada": "canada.ca",
    "india": "gov.in", "ireland": "gov.ie", "kenya": "go.ke", "malaysia": "gov.my",
    "nepal": "gov.np", "new zealand": "govt.nz", "nigeria": "gov.ng", "pakistan": "gov.pk",
    "philippines": "gov.ph", "singapore": "gov.sg", "south africa": "gov.za",
    "sri lanka": "gov.lk", "united arab emirates": "gov.ae", "united kingdom": "gov.uk",
    "united states": "gov",
}

_SHORT_NAMES = {
    "india": r"भारत|Bharat|₹",
    "united states": r"\b(?:USA|U\.S\.A?\.?|US|America)\b",
    "united kingdom": r"\b(?:UK|U\.K\.|Britain|British|England)\b",
    "united arab emirates": r"\b(?:UAE|Dubai)\b",
}
_ALIASES = {
    "us": "united states", "usa": "united states", "united states of america": "united states",
    "uk": "united kingdom", "great britain": "united kingdom", "england": "united kingdom",
    "uae": "united arab emirates", "bharat": "india", "czechia": "czech republic",
}


def search_country(value: str) -> str:
    """A name the search service accepts, or an empty string."""
    name = " ".join(value.casefold().split()).removeprefix("the ")
    name = _ALIASES.get(name, name)
    return name if name in SEARCH_COUNTRIES else ""


def names_country(text: str, country: str) -> bool:
    """Whether a page says it is about this country ("India", "Indian cities", "in the UK")."""
    if re.search(rf"\b{re.escape(country)}", text, re.IGNORECASE):
        return True
    short = _SHORT_NAMES.get(country)
    return bool(short and re.search(short, text))
