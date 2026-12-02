export type Family = "dm" | "beer" | "spirits";

export interface Product {
  code: string;
  label: string;
  family: Family;
  original?: boolean;
}

/** VIP brand codes are truncated at 25 characters; these are the readable names. */
const LABELS: Record<string, [label: string, family?: Family]> = {
  "Dragons Milk": ["Dragon's Milk", "dm"],
  "DM Crimson Keep": ["Crimson Keep", "dm"],
  "DM Tales of Gold": ["Tales of Gold", "dm"],
  "Dragon s Milk Emerald IPA": ["Emerald IPA", "dm"],
  "DM Reserve Coconut Rum": ["Reserve: Coconut Rum Barrel", "dm"],
  "DM Reserve Coffee Chocola": ["Reserve: Coffee Chocolate", "dm"],
  "Dragons Milk Reserve Oatm": ["Reserve: Oatmeal Cookie", "dm"],
  "Dragons Milk Reserve S mo": ["Reserve: S'mores", "dm"],
  "Dragons Milk Reserve DnD": ["Reserve × Dungeons & Dragons", "dm"],
  "Dragons Milk Reserve Rum": ["Reserve: Rum Barrel", "dm"],
  "Dragons Milk Triple Mash": ["Triple Mash", "dm"],
  "Dragons Milk White Stout": ["White Stout", "dm"],
  "Dragons Milk Salted Crml": ["Salted Caramel", "dm"],
  "Dragons Milk Orange Choco": ["Orange Chocolate", "dm"],
  "Dragons Milk Raspb. Hibis": ["Raspberry Hibiscus", "dm"],
  "Dragons Banana Coconut": ["Banana Coconut", "dm"],
  "Dragon s Share Cherry": ["Dragon's Share: Cherry", "dm"],
  "D20 Brew": ["D20 Brew"],
  "DMR 2020-2 Scotch": ["Reserve 2020-2: Scotch Barrel", "dm"],
  "DMR 2021-3 Salted Caramel": ["Reserve 2021-3: Salted Caramel", "dm"],
  "DMR 2022-1 Toasted Chilie": ["Reserve 2022-1: Toasted Chilies", "dm"],
  "DMR Double Barrel Coconut": ["Reserve: Double Barrel Coconut", "dm"],
  "Winter Variety Pack (Beer": ["Winter Variety Pack"],
  "Monkey King Saison": ["Monkey King"],
  "Baked Apple Pie Beer Barr": ["Baked Apple Pie Beer Barrel Bourbon"],
  "Barrel Aged Knickerbocker": ["Barrel-Aged Knickerbocker Gin"],
  "Beer Barrel Bourbon Toast": ["Beer Barrel Bourbon, Toasted"],
  "101 Beer Barrel Bourbon": ["Beer Barrel Bourbon 101"],
  "Espresso Old Fashioned Co": ["Espresso Old Fashioned Cocktail"],
  "Knickerbocker Blueberry G": ["Knickerbocker Blueberry Gin"],
  "Lake Life Day Drink Black": ["Lake Life Day Drink: Blackberry"],
  "Lake Life Day Drink Cherr": ["Lake Life Day Drink: Cherry"],
  "Lake Life Day Drink Pinea": ["Lake Life Day Drink: Pineapple"],
  "Lake Life Day Drinks Vari": ["Lake Life Day Drinks Variety"],
  "LL Seltzer Cherry Lemonad": ["Lake Life Seltzer: Cherry Lemonade"],
  "LL Seltzer Cranberry Lime": ["Lake Life Seltzer: Cranberry Lime"],
  "LL Seltzer Lakeshore Berr": ["Lake Life Seltzer: Lakeshore Berry"],
  "LL Seltzer Pineapple": ["Lake Life Seltzer: Pineapple"],
  "LL Seltzer Variety": ["Lake Life Seltzer Variety"],
  "Origin Bonded Bourbon - D": ["Origin Bottled-in-Bond Bourbon"],
  "Origin Bourbon - Mead Cas": ["Origin Bourbon, Mead Cask"],
  "Origin Single Barrel (95": ["Origin Single Barrel"],
  "Origin Toasted Single Bar": ["Origin Toasted Single Barrel"],
  "RTD Blackberry Bramble": ["Canned Blackberry Bramble"],
  "RTD Blueberry Lemonade": ["Canned Blueberry Lemonade"],
  "RTD Gin Mule": ["Canned Gin Mule"],
  "RTD Mango Margarita": ["Canned Mango Margarita"],
  "RTD Prickly Pear Margarit": ["Canned Prickly Pear Margarita"],
  "RTD Rum Punch": ["Canned Rum Punch"],
  "RTD Tropical Variety 8 Pa": ["Canned Tropical Variety 8-Pack"],
  "RTD Variety 8 Pack": ["Canned Cocktail Variety 8-Pack"],
  "Smores Beer Barrel Bourbo": ["S'mores Beer Barrel Bourbon"],
  "Sweet Heat Beer Barrel Bo": ["Sweet Heat Beer Barrel Bourbon"],
  "Walleye Run   Hunter s B": ["Walleye Run Hunter's Barrel"],
  "Walleye Run Rye Sb": ["Walleye Run Rye, Single Barrel"],
  "Walleye Run Single Malt S": ["Walleye Run Single Malt, Single Barrel"],
  "Taller FMB": ["Taller (malt beverage)"],
};

const titleCase = (s: string) =>
  s
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b([a-z])/gi, (c) => c.toUpperCase())
    .replace(/\b(Ipa|Ll|Rtd|Sb|Vsb|Fmb)\b/g, (w) => w.toUpperCase());

/** The finder's casing and spacing drift between the menu and results ("DM Tales of Gold" vs "Dm Tales Of Gold"). */
export const norm = (code: string) => code.toLowerCase().replace(/\s+/g, " ").trim();

const LABEL_BY_NORM = new Map(Object.entries(LABELS).map(([k, v]) => [norm(k), v]));
const DRAGON = /^(dm|dmr|dragons?) /;
const BEER = /d20 brew|space machine|ichabod|the poet|mad hatter|cabin fever|full circle|monkey king|double zero|taller|\(beer/;
export const ORIGINAL = norm("Dragons Milk");

/** Builds the product catalog from codes seen in the data plus the finder's beer/spirits code lists. */
export function catalog(codes: Iterable<string>, beer: string[], spirits: string[]): Map<string, Product> {
  const spiritSet = new Set(spirits.map(norm));
  const beerSet = new Set(beer.map(norm));
  const out = new Map<string, Product>();
  for (const code of codes) {
    const n = norm(code);
    const known = LABEL_BY_NORM.get(n);
    const family: Family =
      known?.[1] ?? (n === ORIGINAL || DRAGON.test(n) ? "dm" : beerSet.has(n) && !spiritSet.has(n) ? "beer" : BEER.test(n) ? "beer" : "spirits");
    out.set(code, {
      code,
      label: known?.[0] ?? titleCase(code),
      family,
      ...(n === ORIGINAL ? { original: true } : {}),
    });
  }
  return out;
}

export const FAMILY_LABEL: Record<Family, string> = {
  dm: "Dragon's Milk",
  beer: "Other New Holland beer",
  spirits: "Spirits & canned cocktails",
};
