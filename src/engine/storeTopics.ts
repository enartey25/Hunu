/**
 * What a search is about, in the broad terms specialist stores divide themselves by.
 * A furniture shop is not asked for a phone: it saves the buyer's data and the store's
 * servers a search that cannot match.
 */

/** 'home' is the buyer's own country, wherever that is. */
export type StoreRegion = 'home' | 'europe' | 'asia' | 'americas' | 'africa';

export const REGION_LABEL: Record<StoreRegion, string> = {
  home: 'In your country',
  europe: 'Europe',
  asia: 'Asia and the Gulf',
  americas: 'Americas',
  africa: 'Rest of Africa'
};

export type StoreTopic = 'electronics' | 'fashion' | 'home' | 'music' | 'sport' | 'tools';

const TOPIC_WORDS: Record<StoreTopic, RegExp> = {
  electronics:
    /\b(laptops?|notebooks?|macbooks?|imac|computers?|pcs?|monitors?|keyboards?|mouse|mice|printers?|routers?|ssds?|hdds?|hard drives?|flash drives?|usb|ram|gpus?|graphics cards?|rtx|gtx|ryzen|motherboards?|processors?|webcams?|phones?|smartphones?|iphones?|ipads?|tablets?|galaxy|samsung|xiaomi|redmi|pixel|tecno|infinix|itel|oneplus|nokia|headphones?|headsets?|earphones?|earbuds?|airpods|speakers?|soundbars?|tvs?|televisions?|cameras?|consoles?|playstation|ps4|ps5|xbox|nintendo|switch|smart ?watch(?:es)?|chargers?|power ?banks?|projectors?|hp|dell|lenovo|asus|acer|fridges?|refrigerators?|freezers?|air conditioners?|acs?|washing machines?|microwaves?|blenders?|cookers?|irons?|fans?|kettles?)\b/i,
  fashion:
    /\b(shirts?|t-?shirts?|tees?|dress(?:es)?|jeans|trousers|pants|shorts|skirts?|jackets?|coats?|hoodies?|sweaters?|jumpers?|suits?|blazers?|shoes?|sneakers?|trainers?|boots?|heels|sandals?|slippers?|slides|bags?|handbags?|backpacks?|belts?|hats?|caps?|socks|underwear|bras?|swimwear|leggings|kaftans?|smocks?|kente|ankara|jewell?ery|necklaces?|sunglasses|nike|adidas|puma|new balance|converse|vans|jordans?|air force|levi'?s)\b/i,
  home:
    /\b(lamps?|sofas?|couch(?:es)?|chairs?|tables?|desks?|beds?|mattress(?:es)?|wardrobes?|shel(?:f|ves)|bookcases?|drawers?|cabinets?|curtains?|rugs?|carpets?|pillows?|cushions?|duvets?|bedsheets?|bedding|towels?|mirrors?|pots?|pans?|cookware|plates?|cutlery|mugs?|kitchen|furniture|storage box(?:es)?|irons?|kettles?|blenders?)\b/i,
  music:
    /\b(guitars?|ukuleles?|bass|pianos?|synth(?:esi[sz]ers?)?|midi|drums?|cymbals?|violins?|saxophones?|trumpets?|microphones?|mics?|mixers?|audio interfaces?|studio monitors?|headphones?|amplifiers?|amps?|dj)\b/i,
  sport:
    /\b(footballs?|balls?|basketballs?|jerseys?|cleats|football boots|dumbbells?|weights|treadmills?|yoga|gym|fitness|bicycles?|bikes?|cycling|helmets?|tents?|camping|hiking|swimming|goggles|tennis|rackets?|racquets?|badminton|running|skates?|scooters?|sportswear)\b/i,
  tools:
    /\b(drills?|hammers?|spanners?|wrench(?:es)?|screwdrivers?|saws?|grinders?|sanders?|pliers|toolbox(?:es)?|tool ?kits?|tools?|ladders?|generators?|welding|pumps?|paint|taps?|pipes?|sockets?|extension (?:boards?|cables?)|cables?|bulbs?|solar|inverters?|multimeters?)\b/i
};

export function storeTopics(query: string): Set<StoreTopic> {
  return new Set((Object.keys(TOPIC_WORDS) as StoreTopic[]).filter((t) => TOPIC_WORDS[t].test(query)));
}
