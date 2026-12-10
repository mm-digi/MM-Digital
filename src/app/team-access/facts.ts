// Fact of the day for the Team HQ header: one deeply unhinged (but true) fact a
// day, the same for everyone, picked from the date (UK time).

const FACTS = [
  "Wombats do cube-shaped poos. They stack them to mark their territory.",
  "A group of flamingos is called a flamboyance.",
  "Octopuses have three hearts, and two of them stop beating when they swim.",
  "Sea otters hold hands while they sleep so they don’t drift apart.",
  "Cows have best friends and get stressed when they’re separated.",
  "Scotland’s national animal is the unicorn.",
  "Bananas are berries. Strawberries are not.",
  "Honey found in ancient Egyptian tombs was still edible.",
  "A shrimp’s heart is in its head.",
  "Snails can sleep for up to three years.",
  "The Eiffel Tower grows about 15cm taller in summer because the metal expands.",
  "There are more possible games of chess than atoms in the observable universe.",
  "A day on Venus is longer than a year on Venus.",
  "Cleopatra lived closer in time to the Moon landing than to the building of the Great Pyramid.",
  "Oxford University is older than the Aztec Empire.",
  "Sharks existed before trees did.",
  "A cloud can weigh more than a million kilograms.",
  "Goats have rectangular pupils.",
  "Pigeons can tell a Monet from a Picasso.",
  "Crows can hold grudges against specific human faces for years.",
  "The inventor of the Pringles can is buried in one.",
  "Humans share about 60% of their DNA with bananas.",
  "Koalas have fingerprints so like ours they could confuse a crime scene.",
  "Butterflies taste with their feet.",
  "Hot water can freeze faster than cold water. Scientists still argue about why.",
  "Rats laugh when you tickle them.",
  "There’s a basketball court on the top floor of the US Supreme Court building. It’s called the Highest Court in the Land.",
  "Squirrels plant thousands of trees by forgetting where they buried their nuts.",
  "A jiffy is a real unit of time: one hundredth of a second, in electronics.",
  "Male seahorses are the ones that get pregnant.",
  "Dolphins give each other names, in the form of signature whistles.",
  "The dot over a lowercase i or j is called a tittle.",
  "Ravens can learn to talk better than some parrots.",
  "Your stomach gets a new lining every few days so it doesn’t digest itself.",
  "Penguins propose to each other with pebbles.",
  "A teaspoon of neutron star would weigh about a billion tonnes.",
  "Lobsters were once so common in Massachusetts they were fed to prisoners, who complained.",
  "The longest recorded flight of a chicken is 13 seconds.",
  "Tardigrades have survived being sent into open space.",
  "Elephants are one of the few animals that can recognise themselves in a mirror.",
];

/** Today's fact, the same for everyone all day. */
export function factOfTheDay(today: string) {
  let h = 7;
  for (const ch of `fact-${today}`) h = (h * 33 + ch.charCodeAt(0)) >>> 0;
  return FACTS[h % FACTS.length];
}
