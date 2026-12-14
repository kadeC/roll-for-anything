import type { RollTemplate } from './types';

export const ROLL_TEMPLATES: readonly RollTemplate[] = [
  {
    id: 'quick-dinner',
    name: 'Where to Go to Dinner',
    tagline: 'One quick roll to settle the eternal group debate.',
    title: 'Where to Go to Dinner',
    categoryCountLabel: 'Single list · d6',
    categories: [
      {
        name: 'Dinner Spot',
        options: [
          'Tacos & Margaritas',
          'Ramen Shop',
          'Wood-Fired Pizza',
          'Thai Street Food',
          'Smash Burgers',
          'Sushi Counter',
        ],
      },
    ],
  },
  {
    id: 'roll-for-sandwich',
    name: 'Roll for Sandwich',
    tagline: 'The classic chaotic 6-step tabletop sandwich builder.',
    title: 'Roll for Sandwich',
    categoryCountLabel: '6 steps · d6–d8',
    categories: [
      {
        name: 'Bread',
        options: [
          'Sourdough Boule',
          'Toasted Ciabatta',
          'Brioche Bun',
          'Garlic Focaccia',
          'Everything Bagel',
          'Dutch Crunch Roll',
        ],
      },
      {
        name: 'Main',
        options: [
          'Smoked Turkey',
          'Crispy Chicken Cutlet',
          'Pastrami',
          'Roast Beef',
          'Grilled Halloumi',
          'Spicy Italian Salami',
        ],
      },
      {
        name: 'Cheese',
        options: [
          'Sharp Aged Cheddar',
          'Smoked Gouda',
          'Fresh Mozzarella',
          'Pepper Jack',
          'Brie',
          'Provolone',
        ],
      },
      {
        name: 'Roughage',
        options: [
          'Pickled Red Onions',
          'Shredded Lettuce & Tomato',
          'Crisp Arugula',
          'Dill Pickles',
          'Roasted Red Peppers',
          'Sliced Jalapeños',
        ],
      },
      {
        name: 'Wild Magic',
        options: [
          'Kettle Potato Chips',
          'Hot Honey Drizzle',
          'Crispy Bacon',
          'Avocado Mash',
          'Fried Egg',
          'Caramelized Onions',
        ],
      },
      {
        name: 'Sauce',
        options: [
          'Garlic Aioli',
          'Whole Grain Mustard',
          'Chipotle Mayo',
          'Basil Pesto',
          'Balsamic Glaze',
          'Sriracha Ranch',
        ],
      },
    ],
  },
  {
    id: 'drink-order',
    name: 'Roll for a Drink',
    tagline: 'Build a surprise cocktail, mocktail, or café drink.',
    title: 'Roll for a Drink',
    categoryCountLabel: '3 steps · d4–d6',
    categories: [
      {
        name: 'Base',
        options: [
          'Iced Matcha',
          'Espresso Tonic',
          'Sparkling Lemonade',
          'Cold Brew',
          'Ginger Beer',
          'Hibiscus Tea',
        ],
      },
      {
        name: 'Flavor Twist',
        options: [
          'Yuzu Citrus',
          'Vanilla Bean',
          'Blood Orange',
          'Honey Lavender',
          'Spiced Cinnamon',
          'Fresh Mint',
        ],
      },
      {
        name: 'Finish',
        options: [
          'Salted Cream Foam',
          'Tajín Rim',
          'Crushed Ice & Lime',
          'Splash of Oat Milk',
        ],
      },
    ],
  },
  {
    id: 'dinner-night-out',
    name: 'Full Date / Hangout Night',
    tagline: 'Chain dinner, drinks, and a post-dinner activity.',
    title: 'Tonight’s Game Plan',
    categoryCountLabel: '3 steps · d6',
    categories: [
      {
        name: 'Dinner',
        options: [
          'Korean BBQ',
          'Neapolitan Pizza',
          'Street Tacos',
          'Neighborhood Diner',
          'Mediterranean Grill',
          'Pho & Bahn Mi',
        ],
      },
      {
        name: 'Drink / Treat',
        options: [
          'Craft Cocktail Bar',
          'Gelato Walk',
          'Boba Shop',
          'Local Brewery',
          'Late-Night Pie Slice',
          'Rooftop Mocktails',
        ],
      },
      {
        name: 'Activity',
        options: [
          'Arcade / Pinball',
          'Bowling',
          'Indie Movie',
          'Board Game Café',
          'Live Music / Trivia',
          'Night Market Stroll',
        ],
      },
    ],
  },
  {
    id: 'blank-slate',
    name: 'Blank Slate',
    tagline: 'Start fresh with a single empty list for anything.',
    title: 'What Are We Rolling For?',
    categoryCountLabel: 'Single list · custom',
    categories: [
      {
        name: 'Options',
        options: [],
      },
    ],
  },
] as const;
