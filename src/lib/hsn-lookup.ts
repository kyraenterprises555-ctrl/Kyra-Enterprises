/**
 * Predefined and verified GST HSN classifications for Kyra Enterprises.
 * Classification adheres to Indian GST Tariff Schedule (Chapters 84, 85, 94).
 * IMPORTANT: HSN classification must strictly come from verified mappings or be confirmed by authorized user.
 */

export interface VerifiedHsnEntry {
  hsnCode: string;
  gstRate: number;
  categoryName: string;
  description: string;
  keywords: string[];
}

export const VERIFIED_HSN_CATALOG: VerifiedHsnEntry[] = [
  {
    hsnCode: "84145110",
    gstRate: 18,
    categoryName: "Fans & Ventilation",
    description: "Table fans, roof fans or window fans, with self-contained electric motor",
    keywords: ["table fan", "window fan", "instabreeze", "esteem", "multipurpose fan", "desk fan"],
  },
  {
    hsnCode: "84145120",
    gstRate: 18,
    categoryName: "Fans & Ventilation",
    description: "Ceiling fans (CF), with self-contained electric motor",
    keywords: ["ceiling fan", "cf", "chetak", "maxima", "1200 mm", "1200mm", "900 mm", "900mm", "600 mm", "600mm", "breeze"],
  },
  {
    hsnCode: "84145130",
    gstRate: 18,
    categoryName: "Fans & Ventilation",
    description: "Pedestal fans and Farrata heavy-duty fans",
    keywords: ["pedestal fan", "farrata", "stand fan", "standing fan"],
  },
  {
    hsnCode: "84145990",
    gstRate: 18,
    categoryName: "Fans & Ventilation",
    description: "Exhaust fans and other ventilation fans",
    keywords: ["exhaust fan", "ex fan", "dom ex", "bahar", "ventilation", "exhaust"],
  },
  {
    hsnCode: "85164000",
    gstRate: 18,
    categoryName: "Home Appliances - Irons",
    description: "Electric smoothing irons (Dry & Steam irons)",
    keywords: ["dry iron", "steam iron", "iron", "dx 16", "dhx 9", "dx 7", "popular 1000", "majesty canvas"],
  },
  {
    hsnCode: "85167100",
    gstRate: 18,
    categoryName: "Kitchen Appliances - Kettles",
    description: "Electro-thermic appliances: Coffee or tea makers, electric kettles",
    keywords: ["kettle", "electric kettle", "dlx kettle", "ktx", "tea maker"],
  },
  {
    hsnCode: "85094090",
    gstRate: 18,
    categoryName: "Kitchen Appliances - Kettles",
    description: "Electro-mechanical domestic food grinders, mixers, and juicers",
    keywords: ["mixer", "grinder", "juicer", "jmg", "ninja", "notch", "jx 4", "jhx 4"],
  },
  {
    hsnCode: "85161000",
    gstRate: 18,
    categoryName: "Water Heaters & Coolers",
    description: "Electric instantaneous or storage water heaters and immersion heaters",
    keywords: ["water heater", "geyser", "astor", "immersion rod", "immersion heater"],
  },
  {
    hsnCode: "84796000",
    gstRate: 18,
    categoryName: "Water Heaters & Coolers",
    description: "Evaporative air coolers (Domestic & commercial)",
    keywords: ["air cooler", "cooler", "desert cooler", "room cooler"],
  },
  {
    hsnCode: "85166000",
    gstRate: 18,
    categoryName: "Kitchen Appliances - Kettles",
    description: "Other ovens, cookers, cooking plates, boiling rings, grillers, roasters",
    keywords: ["induction", "cooktop", "induction cooktop", "hot plate", "grill", "toaster"],
  },
  {
    hsnCode: "85395000",
    gstRate: 18,
    categoryName: "Lighting & Electricals",
    description: "Light-emitting diode (LED) lamps and light sources",
    keywords: ["led", "bulb", "led bulb", "tubelight", "led batten", "panel light", "downlight"],
  },
  {
    hsnCode: "85444990",
    gstRate: 18,
    categoryName: "Wires & Electrical Accessories",
    description: "Insulated electric conductors / wires for a voltage not exceeding 1000 V",
    keywords: ["wire", "cable", "flexible wire", "copper wire", "submersible cable"],
  },
  {
    hsnCode: "85366990",
    gstRate: 18,
    categoryName: "Switches & Switchgear",
    description: "Plugs and sockets, switches for voltage not exceeding 1000 V",
    keywords: ["switch", "socket", "plug", "mcb", "distribution board", "modular switch"],
  },
];

/**
 * Suggests verified HSN code and GST rate for a given product name / category.
 * If no verified rule matches, returns null so that an unverified HSN code is never guessed.
 */
export function suggestVerifiedHsnAndGst(
  productName: string,
  categoryName?: string
): {
  hsnCode: string;
  gstRate: number;
  categoryName: string;
  matchedRule: string;
  description: string;
} | null {
  if (!productName || !productName.trim()) return null;
  const pNameLower = productName.toLowerCase().trim();
  const cNameLower = (categoryName || "").toLowerCase().trim();

  // 1. Direct match by keyword specificity
  for (const entry of VERIFIED_HSN_CATALOG) {
    for (const kw of entry.keywords) {
      if (pNameLower.includes(kw)) {
        return {
          hsnCode: entry.hsnCode,
          gstRate: entry.gstRate,
          categoryName: entry.categoryName,
          matchedRule: `Keyword match: "${kw}"`,
          description: entry.description,
        };
      }
    }
  }

  // 2. Category fallback if category was provided and matches verified categories
  if (cNameLower) {
    for (const entry of VERIFIED_HSN_CATALOG) {
      if (cNameLower.includes(entry.categoryName.toLowerCase())) {
        return {
          hsnCode: entry.hsnCode,
          gstRate: entry.gstRate,
          categoryName: entry.categoryName,
          matchedRule: `Category match: "${entry.categoryName}"`,
          description: entry.description,
        };
      }
    }
  }

  return null;
}

/**
 * Automatically generates a unique, human-readable SKU code.
 * Extracts model/code in parentheses (e.g. "(440302)" -> "KE-440302")
 * or creates a standardized slug like "KE-FAN-1200" / "KE-PRD-025",
 * ensuring no collision with existing SKUs in the catalog.
 */
export function generateUniqueSku(
  productName: string,
  existingSkus: string[] | Set<string>
): string {
  const existingSet = new Set(
    Array.from(existingSkus).map((s) => String(s).toUpperCase().trim())
  );

  const trimmed = (productName || "").trim();
  if (!trimmed) {
    let nextNum = 1;
    while (existingSet.has(`KE-PRD-${String(nextNum).padStart(3, "0")}`)) {
      nextNum++;
    }
    return `KE-PRD-${String(nextNum).padStart(3, "0")}`;
  }

  // Check for model numbers in parentheses: e.g. "Bajaj Dx 16 Dry Iron (440323)" -> "KE-440323"
  const parentheticalMatch = trimmed.match(/\(([A-Za-z0-9_-]+)\)/);
  if (parentheticalMatch && parentheticalMatch[1]) {
    const rawCode = parentheticalMatch[1].trim().toUpperCase();
    const candidate = `KE-${rawCode}`;
    if (!existingSet.has(candidate)) {
      return candidate;
    }
  }

  // Check for 4-6 digit model number standalone: e.g. "410700" or "251413"
  const digitsMatch = trimmed.match(/\b(\d{4,6}[A-Z]{0,2})\b/);
  if (digitsMatch && digitsMatch[1]) {
    const candidate = `KE-${digitsMatch[1].toUpperCase()}`;
    if (!existingSet.has(candidate)) {
      return candidate;
    }
  }

  // Create semantic prefix based on product keywords
  const lower = trimmed.toLowerCase();
  let prefix = "PRD";
  if (lower.includes("fan") || lower.includes("cf") || lower.includes("farrata") || lower.includes("exhaust")) {
    prefix = "FAN";
  } else if (lower.includes("iron")) {
    prefix = "IRN";
  } else if (lower.includes("kettle") || lower.includes("mixer") || lower.includes("grinder")) {
    prefix = "KIT";
  } else if (lower.includes("cooler") || lower.includes("geyser") || lower.includes("heater")) {
    prefix = "APP";
  } else if (lower.includes("led") || lower.includes("bulb") || lower.includes("light")) {
    prefix = "LGT";
  }

  // Find next available sequential SKU with prefix
  let seq = 1;
  while (true) {
    const candidate = `KE-${prefix}-${String(seq).padStart(3, "0")}`;
    if (!existingSet.has(candidate)) {
      return candidate;
    }
    seq++;
  }
}
