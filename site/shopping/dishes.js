// What the shopping list knows: things to buy, in the order of a supermarket, and dishes.
// Things: "Name|other words", one per line under their aisle, in English and German. A * marks what is probably at home.
// Dishes: "Name|other names|ingredients for two people". An ingredient is the name of a thing, with an amount and a unit in front if it matters.
// Plurals and accents do not matter (stem in list.js). Run "node tools/check-dishes.mjs" after a change.
const AISLES = {
'Fruit and vegetables': `
Onions|Zwiebel
Red onions|rote Zwiebel
Spring onions|Frühlingszwiebel, Lauchzwiebel, scallion
Garlic|Knoblauch, Knoblauchzehe
Ginger|Ingwer
Potatoes|Kartoffel
Sweet potatoes|Süßkartoffel
Carrots|Karotte, Möhre, Mohrrübe
Tomatoes|Tomate
Cherry tomatoes|Kirschtomate, Cocktailtomate
Bell peppers|Peppers, Paprika, Paprikaschote, red pepper, rote Paprika
Cucumber|Gurke, Salatgurke
Courgettes|Zucchini
Aubergine|eggplant
Mushrooms|Champignon, Pilze
Spinach|Spinat, Babyspinat, Blattspinat
Broccoli|Brokkoli
Cauliflower|Blumenkohl
Leek|Lauch, Porree
Celery|Sellerie, Staudensellerie
Cabbage|Weißkohl, Kohl
Red cabbage|Rotkohl, Blaukraut
Pumpkin|Kürbis, Hokkaido, squash
Asparagus|Spargel
Green beans|grüne Bohnen, Buschbohnen
Lettuce|Salatkopf, Kopfsalat, Eisbergsalat, Römersalat, romaine
Rocket|Rucola, arugula
Avocados|Avocado
Chilli|Chilischote, chili pepper, Peperoni
Radishes|Radieschen
Beetroot|rote Bete
Bean sprouts|Sojasprossen, Mungbohnensprossen
Pak choi|bok choy
Basil|Basilikum
Parsley|Petersilie
Coriander|Koriander, cilantro
Chives|Schnittlauch
Dill
Mint|Minze
Rosemary|Rosmarin
Thyme|Thymian
Soup vegetables|Suppengrün
Lemons|Zitrone
Limes|Limette
Apples|Apfel
Bananas|Banane, banana
Oranges|Orange
Pears|Birne
Grapes|Trauben, Weintrauben
Strawberries|Erdbeere, strawberry
Blueberries|Blaubeere, Heidelbeere, blueberry
Raspberries|Himbeere, raspberry
Mango
Pineapple|Ananas`,
'Bread': `
Bread|Brot, sourdough
Rolls|Brötchen, Semmel, bread rolls
Toast|Toastbrot, sliced bread
Baguette
Burger buns|Burgerbrötchen, Hamburgerbrötchen, burger bun
Hot dog buns|Hotdog Brötchen
Flatbread|Fladenbrot, pita, Pitabrot
Naan|Naanbrot
Tortillas|Wraps, tortilla wraps, Weizentortillas
Pretzels|Brezel, Breze`,
'Pasta, rice and tins': `
Spaghetti
Pasta|Nudeln, penne, fusilli, noodles
Tagliatelle|Bandnudeln, linguine, fettuccine
Macaroni|Makkaroni
Lasagne sheets|Lasagneplatten, lasagna sheets
Gnocchi
Rice|Reis, Basmati, Basmatireis, basmati rice, Jasminreis
Risotto rice|Risottoreis, arborio
Couscous
Bulgur
Quinoa
Asian noodles|Mie Nudeln, Eiernudeln, Ramennudeln, egg noodles, ramen noodles, udon
Rice noodles|Reisnudeln
Red lentils|rote Linsen
Lentils|Linsen
Chickpeas|Kichererbsen, chickpea
Kidney beans|Kidneybohnen
Black beans|schwarze Bohnen
Baked beans
Chopped tomatoes|gehackte Tomaten, Dosentomaten, tinned tomatoes, canned tomatoes, stückige Tomaten
Passata|passierte Tomaten
Tomato paste|Tomatenmark
Sweetcorn|Mais, corn
Coconut milk|Kokosmilch
Tuna|Thunfisch
Olives|Oliven
Capers|Kapern
Pickles|Gewürzgurken, Essiggurken, gherkin
Dried tomatoes|getrocknete Tomaten
Sauerkraut
Pesto
Tomato sauce|Tomatensauce, Tomatensoße, pasta sauce
Oats|Haferflocken, porridge oats
Muesli|Müsli, cereal, granola
Taco shells
Tortilla chips|Nachochips`,
'Spices, sauces and baking': `
*Salt|Salz
*Pepper|Pfeffer
*Olive oil|Olivenöl
*Oil|Öl, Sonnenblumenöl, Rapsöl, vegetable oil
*Vinegar|Essig, Balsamico, balsamic vinegar
*Sugar|Zucker
*Flour|Mehl
*Vegetable stock|Gemüsebrühe, Brühe, stock, broth
*Mustard|Senf
*Ketchup
*Honey|Honig
*Paprika powder|Paprikapulver
*Oregano
*Italian herbs|italienische Kräuter
*Cinnamon|Zimt
*Nutmeg|Muskat, Muskatnuss
*Bay leaves|Lorbeerblatt, Lorbeer
*Baking powder|Backpulver
Soy sauce|Sojasauce, Sojasoße
Sesame oil|Sesamöl
Sesame|Sesamsamen
Curry powder|Currypulver
Curry paste|Currypaste, rote Currypaste, red curry paste
Garam masala
Cumin|Kreuzkümmel
Turmeric|Kurkuma
Chilli flakes|Chiliflocken, Chilipulver
Taco seasoning|Taco Gewürz, Fajita Gewürz
Peanut butter|Erdnussbutter, Erdnussmus
Tahini
Mayonnaise|Mayo
Breadcrumbs|Semmelbrösel, Paniermehl
Cornflour|Speisestärke, Stärke, cornstarch
Yeast|Hefe, Trockenhefe
Vanilla sugar|Vanillezucker
Maple syrup|Ahornsirup
Jam|Marmelade, Konfitüre
Chocolate spread|Nutella
Gravy|Bratensoße, Bratensauce
Fried onions|Röstzwiebeln
Nori sheets|Nori, Noriblätter
Rice vinegar|Reisessig`,
'Meat and fish': `
Minced beef|Hackfleisch, Rinderhack, Hack, mince, ground beef, minced meat
Chicken breast|Hähnchenbrust, Hähnchen, chicken, Huhn, Hühnchen
Chicken legs|Hähnchenschenkel, chicken thighs
Whole chicken|ganzes Hähnchen, Suppenhuhn
Beef|Rindfleisch, stewing beef, Gulaschfleisch
Beef roast|Rinderbraten
Steaks|Steak, Rumpsteak
Pork schnitzel|Schweineschnitzel
Pork|Schweinefleisch
Bacon|Speck, Pancetta, Guanciale, Speckwürfel
Ham|Schinken, Kochschinken
Salami
Sausages|Bratwurst, Wurst, Würstchen, Wiener
Burger patties|Burger Patty
Salmon|Lachs, Lachsfilet
Smoked salmon|Räucherlachs
White fish|Fischfilet, Kabeljau, Seelachs, cod, fish, Fisch
Prawns|Garnelen, Shrimps, Scampi`,
'Milk, cheese and eggs': `
Milk|Milch
Oat milk|Hafermilch, Haferdrink
Eggs|Ei, Eier
Butter
Cream|Sahne, Schlagsahne, Kochsahne
Crème fraîche
Sour cream|saure Sahne, Schmand
Yoghurt|Joghurt, Naturjoghurt, yogurt, Greek yoghurt
Quark
Cream cheese|Frischkäse
Cheese|Käse
Grated cheese|Reibekäse, geriebener Käse
Mountain cheese|Bergkäse, Emmentaler, Gruyère
Cheddar
Mozzarella
Parmesan|Pecorino, Grana Padano
Feta|feta cheese, Schafskäse, Hirtenkäse
Halloumi
Goat cheese|Ziegenkäse
Paneer
Camembert
Raclette cheese|Raclettekäse
Tofu|Räuchertofu
Hummus
Tzatziki
Pizza dough|Pizzateig
Puff pastry|Blätterteig
Shortcrust pastry|Mürbeteig, Quicheteig
Spätzle
Maultaschen
Tortellini|Ravioli
Potato dumplings|Knödel, Kartoffelknödel, Klöße`,
'Snacks and sweets': `
Chocolate|Schokolade
Crisps|Chips, Kartoffelchips
Nuts|Nüsse, Cashews, cashew nuts, Mandeln, almonds, walnuts, Walnüsse
Peanuts|Erdnüsse
Pine nuts|Pinienkerne
Biscuits|Kekse, cookies
Gummy bears|Gummibärchen, Haribo
Popcorn`,
'Drinks': `
Water|Wasser, Mineralwasser, Sprudel
Coffee|Kaffee, Kaffeebohnen
Tea|Tee
Juice|Saft, Orangensaft, orange juice, Apfelsaft
Cola|Coke
Beer|Bier
Red wine|Rotwein
White wine|Weißwein, wine, Wein`,
'Household': `
Toilet paper|Klopapier, Toilettenpapier
Kitchen roll|Küchenrolle, Küchenpapier
Tissues|Taschentücher
Washing-up liquid|Spülmittel, dish soap
Dishwasher tablets|Spülmaschinentabs, Spültabs
Washing powder|Waschmittel, laundry detergent
Bin bags|Müllbeutel, Müllsäcke
Baking paper|Backpapier
Cling film|Frischhaltefolie
Aluminium foil|Alufolie
Toothpaste|Zahnpasta
Shampoo
Shower gel|Duschgel
Soap|Seife, Handseife
Deodorant|Deo
Sponges|Schwämme
Batteries|Batterien`,
'Frozen': `
Frozen pizza|Tiefkühlpizza, TK Pizza
Frozen spinach|Rahmspinat, Tiefkühlspinat
Peas|Erbsen
Chips for the oven|Pommes, french fries, fries
Fish fingers|Fischstäbchen
Frozen berries|Beeren, Tiefkühlbeeren, berries
Frozen vegetables|Tiefkühlgemüse, Gemüsemischung
Ice cream|Eis, Speiseeis
Edamame`,
};

const DISHES = `
Spaghetti bolognese|bolognese, spag bol, Spaghetti Bolo, Nudeln mit Hackfleischsoße|250 g Spaghetti, 300 g Minced beef, 1 Onions, 1 Carrots, 2 cloves Garlic, 1 tin Chopped tomatoes, 1 tbsp Tomato paste, 40 g Parmesan, Olive oil, Oregano, Salt, Pepper
Spaghetti carbonara|carbonara|250 g Spaghetti, 120 g Bacon, 3 Eggs, 60 g Parmesan, Salt, Pepper
Pasta with tomato sauce|Nudeln mit Tomatensoße, Spaghetti Napoli, Pasta Napoli, tomato pasta, pasta pomodoro|250 g Pasta, 1 tin Chopped tomatoes, 1 Onions, 2 cloves Garlic, 1 bunch Basil, 40 g Parmesan, Olive oil, Salt, Pepper
Pasta with pesto|Nudeln mit Pesto, pesto pasta, Spaghetti Pesto|250 g Pasta, 1 jar Pesto, 200 g Cherry tomatoes, 40 g Parmesan, Salt
Pasta arrabbiata|arrabbiata, arrabiata, Penne arrabbiata|250 g Pasta, 1 tin Chopped tomatoes, 3 cloves Garlic, 1 Chilli, 40 g Parmesan, Olive oil, Salt
Pasta aglio e olio|aglio e olio, Spaghetti aglio e olio|250 g Spaghetti, 4 cloves Garlic, 1 Chilli, 1 bunch Parsley, 40 g Parmesan, Olive oil, Salt
Pasta with salmon|Lachsnudeln, Nudeln mit Lachs, salmon pasta, Lachs Sahne Nudeln|250 g Tagliatelle, 250 g Salmon, 200 ml Cream, 1 Onions, 1 Lemons, 1 bunch Dill, Salt, Pepper
Pasta with tuna|Thunfischnudeln, Nudeln mit Thunfisch, tuna pasta|250 g Pasta, 1 tin Tuna, 1 tin Chopped tomatoes, 1 Onions, 1 cloves Garlic, 1 jar Capers, Olive oil, Salt, Pepper
Pasta with spinach and cream|Spinatnudeln, Nudeln mit Spinat, spinach pasta|250 g Tagliatelle, 200 g Spinach, 200 ml Cream, 2 cloves Garlic, 40 g Parmesan, Nutmeg, Salt, Pepper
Pasta with mushrooms|Pilznudeln, Nudeln mit Pilzen, mushroom pasta|250 g Tagliatelle, 250 g Mushrooms, 200 ml Cream, 1 Onions, 1 bunch Parsley, 40 g Parmesan, Salt, Pepper
Baked feta pasta|Feta Pasta, Ofenfeta Nudeln|250 g Pasta, 200 g Feta, 500 g Cherry tomatoes, 3 cloves Garlic, 1 bunch Basil, Olive oil, Salt, Pepper
Pasta bake|Nudelauflauf, Nudelgratin|250 g Pasta, 150 g Ham, 200 ml Cream, 2 Eggs, 150 g Grated cheese, 1 Onions, Nutmeg, Salt, Pepper
Pasta salad|Nudelsalat|250 g Pasta, 1 Bell peppers, 1 Cucumber, 200 g Cherry tomatoes, 125 g Mozzarella, 1 jar Pesto, Olive oil, Vinegar, Salt, Pepper
Lasagne|lasagna, Lasagne Bolognese|200 g Lasagne sheets, 400 g Minced beef, 1 Onions, 1 Carrots, 2 cloves Garlic, 1 tin Chopped tomatoes, 1 tbsp Tomato paste, 400 ml Milk, 40 g Butter, 150 g Grated cheese, Flour, Nutmeg, Olive oil, Salt, Pepper
Vegetable lasagne|Gemüselasagne, vegetarian lasagne, vegetarische Lasagne, veggie lasagne|200 g Lasagne sheets, 1 Courgettes, 1 Aubergine, 1 Bell peppers, 1 Onions, 2 cloves Garlic, 1 tin Chopped tomatoes, 400 ml Milk, 40 g Butter, 150 g Grated cheese, Flour, Olive oil, Salt, Pepper
Mac and cheese|macaroni cheese, Käsemakkaroni|250 g Macaroni, 200 g Cheddar, 400 ml Milk, 30 g Butter, 40 g Breadcrumbs, Flour, Mustard, Salt, Pepper
Gnocchi with tomato and mozzarella|Gnocchi Auflauf, gnocchi bake, Gnocchi Pfanne|500 g Gnocchi, 1 tin Chopped tomatoes, 125 g Mozzarella, 1 Onions, 1 bunch Basil, Olive oil, Salt, Pepper
Tortellini in cream sauce|Tortellini alla panna, Tortellini mit Schinken|500 g Tortellini, 100 g Ham, 200 ml Cream, 40 g Parmesan, Nutmeg, Salt, Pepper
Cheese spätzle|Käsespätzle, Kässpatzen, Kasspatzen|500 g Spätzle, 200 g Mountain cheese, 2 Onions, 30 g Butter, 1 bunch Chives, Salt, Pepper
Risotto|mushroom risotto, Pilzrisotto|200 g Risotto rice, 250 g Mushrooms, 1 Onions, 1 cloves Garlic, 100 ml White wine, 50 g Parmesan, 30 g Butter, Vegetable stock, Olive oil, Salt, Pepper
Pizza|homemade pizza, Pizza Margherita, margherita|1 pack Pizza dough, 200 g Passata, 250 g Mozzarella, 1 bunch Basil, Olive oil, Oregano, Salt
Pizza salami||1 pack Pizza dough, 200 g Passata, 200 g Mozzarella, 80 g Salami, Oregano, Salt
Tarte flambée|Flammkuchen|1 pack Pizza dough, 200 g Crème fraîche, 125 g Bacon, 2 Onions, Nutmeg, Salt, Pepper
Quiche|Quiche Lorraine|1 pack Shortcrust pastry, 150 g Bacon, 1 Leek, 200 ml Cream, 3 Eggs, 100 g Grated cheese, Nutmeg, Salt, Pepper
Chicken curry|curry, Hähnchencurry, Hühnchen Curry|300 g Chicken breast, 1 tin Coconut milk, 1 Bell peppers, 1 Onions, 2 cloves Garlic, 20 g Ginger, 2 tbsp Curry powder, 150 g Rice, Oil, Salt
Vegetable curry|Gemüsecurry, veggie curry, vegan curry, veganes Curry|1 tin Coconut milk, 1 tin Chickpeas, 1 Bell peppers, 2 Carrots, 1 Broccoli, 1 Onions, 20 g Ginger, 2 tbsp Curry powder, 150 g Rice, Oil, Salt
Thai curry|red curry, rotes Curry, green curry, grünes Curry, Rotes Thai Curry|300 g Chicken breast, 1 tin Coconut milk, 2 tbsp Curry paste, 1 Bell peppers, 150 g Green beans, 1 Limes, 150 g Rice, Soy sauce, Oil
Chickpea curry|Kichererbsencurry, chana masala|2 tin Chickpeas, 1 tin Chopped tomatoes, 1 tin Coconut milk, 1 Onions, 2 cloves Garlic, 20 g Ginger, 2 tbsp Curry powder, 150 g Rice, Oil, Salt
Dal|Daal, dhal, lentil curry, Linsencurry, Linsen Dal|200 g Red lentils, 1 tin Coconut milk, 1 tin Chopped tomatoes, 1 Onions, 2 cloves Garlic, 20 g Ginger, 1 tbsp Curry powder, 1 tsp Turmeric, 150 g Rice, Oil, Salt
Butter chicken|Murgh Makhani|400 g Chicken breast, 150 g Yoghurt, 1 tin Chopped tomatoes, 150 ml Cream, 40 g Butter, 1 Onions, 2 cloves Garlic, 20 g Ginger, 2 tbsp Garam masala, 150 g Rice, Salt
Chicken tikka masala|tikka masala|400 g Chicken breast, 150 g Yoghurt, 1 tin Chopped tomatoes, 150 ml Cream, 1 Onions, 2 cloves Garlic, 20 g Ginger, 2 tbsp Garam masala, 1 tsp Turmeric, 150 g Rice, Oil, Salt
Palak paneer|saag paneer|225 g Paneer, 400 g Spinach, 1 Onions, 2 cloves Garlic, 20 g Ginger, 100 ml Cream, 1 tbsp Garam masala, 150 g Rice, Oil, Salt
Fried rice|gebratener Reis, egg fried rice, nasi goreng|200 g Rice, 2 Eggs, 1 Carrots, 100 g Peas, 1 bunch Spring onions, 2 cloves Garlic, 3 tbsp Soy sauce, 1 tbsp Sesame oil, Oil
Fried noodles|gebratene Nudeln, chow mein, bami goreng, Asianudeln, stir fried noodles|250 g Asian noodles, 250 g Chicken breast, 1 Bell peppers, 1 Carrots, 1 bunch Spring onions, 2 cloves Garlic, 3 tbsp Soy sauce, 1 tbsp Sesame oil, Oil
Vegetable stir-fry|stir fry, Wok, Gemüsepfanne, Wokgemüse, Asiapfanne|1 Broccoli, 1 Bell peppers, 2 Carrots, 150 g Mushrooms, 200 g Tofu, 2 cloves Garlic, 20 g Ginger, 3 tbsp Soy sauce, 150 g Rice, Oil
Pad thai||200 g Rice noodles, 200 g Prawns, 2 Eggs, 100 g Bean sprouts, 1 bunch Spring onions, 50 g Peanuts, 1 Limes, 3 tbsp Soy sauce, Sugar, Oil
Ramen|ramen soup, Ramensuppe|200 g Asian noodles, 2 Eggs, 200 g Pork, 1 Pak choi, 1 bunch Spring onions, 100 g Mushrooms, 20 g Ginger, 2 cloves Garlic, 4 tbsp Soy sauce, Vegetable stock
Sushi|maki|250 g Rice, 1 pack Nori sheets, 200 g Smoked salmon, 1 Avocados, 1 Cucumber, 3 tbsp Rice vinegar, 3 tbsp Soy sauce, 1 tbsp Sesame, Sugar, Salt
Poke bowl|bowl, Sushi Bowl, Buddha Bowl|150 g Rice, 200 g Salmon, 1 Avocados, 1 Cucumber, 100 g Edamame, 2 Carrots, 1 bunch Spring onions, 1 Limes, 3 tbsp Soy sauce, 1 tbsp Sesame
Peanut noodles|Erdnussnudeln, peanut butter noodles|250 g Asian noodles, 4 tbsp Peanut butter, 3 tbsp Soy sauce, 1 Limes, 1 Carrots, 1 Cucumber, 1 bunch Spring onions, 2 cloves Garlic
Chili con carne|chili, chilli con carne|300 g Minced beef, 1 tin Kidney beans, 1 tin Sweetcorn, 1 tin Chopped tomatoes, 1 Onions, 1 Bell peppers, 2 cloves Garlic, 1 tsp Cumin, 1 tsp Chilli flakes, 150 g Rice, Oil, Salt
Chili sin carne|vegetarian chili, vegetarisches Chili, veganes Chili, vegan chili, veggie chili|1 tin Kidney beans, 1 tin Black beans, 1 tin Sweetcorn, 1 tin Chopped tomatoes, 1 Onions, 1 Bell peppers, 2 cloves Garlic, 1 tsp Cumin, 1 tsp Chilli flakes, 150 g Rice, Oil, Salt
Tacos|taco|8 Taco shells, 300 g Minced beef, 1 tin Sweetcorn, 200 g Tomatoes, 1 Lettuce, 1 Avocados, 150 g Sour cream, 100 g Grated cheese, 1 pack Taco seasoning, 1 Limes
Burritos|burrito, burrito bowl|4 Tortillas, 300 g Minced beef, 1 tin Kidney beans, 1 tin Sweetcorn, 100 g Rice, 1 Avocados, 150 g Sour cream, 100 g Grated cheese, 1 pack Taco seasoning
Fajitas|fajita|6 Tortillas, 300 g Chicken breast, 2 Bell peppers, 1 Onions, 1 Avocados, 150 g Sour cream, 1 Limes, 1 pack Taco seasoning, Oil
Quesadillas|quesadilla|4 Tortillas, 200 g Grated cheese, 1 tin Sweetcorn, 1 tin Black beans, 1 Bell peppers, 150 g Sour cream, Oil
Filled wraps|chicken wraps, Hähnchen Wraps|4 Tortillas, 250 g Chicken breast, 1 Lettuce, 200 g Tomatoes, 1 Cucumber, 150 g Yoghurt, Oil, Salt, Pepper
Nachos|loaded nachos|200 g Tortilla chips, 150 g Grated cheese, 1 tin Kidney beans, 200 g Tomatoes, 1 Avocados, 150 g Sour cream, 1 Limes
Guacamole||3 Avocados, 1 Limes, 1 Tomatoes, 1 Red onions, 1 bunch Coriander, Salt, Pepper
Burgers|burger, hamburger, cheeseburger|2 Burger buns, 300 g Minced beef, 2 slices Cheddar, 1 Lettuce, 1 Tomatoes, 1 Red onions, 1 jar Pickles, Ketchup, Mustard, Oil, Salt, Pepper
Veggie burgers|veggie burger, vegetarian burger, Gemüseburger, halloumi burger|2 Burger buns, 200 g Halloumi, 1 Lettuce, 1 Tomatoes, 1 Red onions, 1 Avocados, Ketchup, Oil
Hot dogs|hot dog, Hotdog|4 Hot dog buns, 4 Sausages, 1 jar Pickles, 1 pack Fried onions, Ketchup, Mustard
Schnitzel|Wiener Schnitzel, schnitzel with chips, Schnitzel mit Pommes|2 Pork schnitzel, 1 Eggs, 80 g Breadcrumbs, 400 g Chips for the oven, 1 Lemons, Flour, Oil, Salt, Pepper
Steak with potatoes|steak and potatoes, Steak mit Kartoffeln, steak and chips, steak frites|2 Steaks, 500 g Potatoes, 200 g Green beans, 30 g Butter, 2 cloves Garlic, 1 bunch Rosemary, Oil, Salt, Pepper
Sausages and mash|bangers and mash, Bratwurst mit Kartoffelbrei, Würstchen mit Kartoffelpüree|4 Sausages, 600 g Potatoes, 100 ml Milk, 40 g Butter, 2 Onions, 1 pack Gravy, Nutmeg, Salt
Currywurst|Currywurst mit Pommes, currywurst and chips|2 Sausages, 400 g Chips for the oven, 1 tbsp Curry powder, Ketchup, Oil
Goulash|Gulasch|500 g Beef, 3 Onions, 2 Bell peppers, 2 tbsp Tomato paste, 100 ml Red wine, 250 g Pasta, Paprika powder, Vegetable stock, Oil, Salt, Pepper
Roast chicken|Brathähnchen, roast chicken with vegetables, Hähnchen aus dem Ofen|1 Whole chicken, 600 g Potatoes, 3 Carrots, 2 Onions, 1 Lemons, 1 bunch Rosemary, Paprika powder, Oil, Salt, Pepper
Roulades|Rouladen, Rinderrouladen|4 slices Beef roast, 4 slices Bacon, 2 Onions, 1 jar Pickles, 1 Soup vegetables, 100 ml Red wine, 1 Red cabbage, 1 pack Potato dumplings, Mustard, Oil, Salt, Pepper
Meatballs|Frikadellen, Buletten, Fleischpflanzerl, Köttbullar|400 g Minced beef, 1 Onions, 1 Eggs, 60 g Breadcrumbs, 600 g Potatoes, 200 ml Cream, Mustard, Oil, Salt, Pepper
Moussaka||1 Aubergine, 400 g Potatoes, 300 g Minced beef, 1 tin Chopped tomatoes, 1 Onions, 2 cloves Garlic, 300 ml Milk, 100 g Grated cheese, 30 g Butter, Flour, Cinnamon, Olive oil, Salt
Gyros|gyros with tzatziki, Gyros mit Tzatziki, souvlaki|400 g Pork, 1 Flatbread, 200 g Tzatziki, 1 Red onions, 200 g Tomatoes, 1 Lettuce, Oregano, Olive oil, Salt
Falafel|Falafel Wrap|2 tin Chickpeas, 1 Onions, 2 cloves Garlic, 1 bunch Parsley, 1 tsp Cumin, 1 Flatbread, 200 g Hummus, 1 Cucumber, 200 g Tomatoes, Flour, Oil, Salt
Shakshuka|Schakschuka|4 Eggs, 1 tin Chopped tomatoes, 1 Bell peppers, 1 Onions, 2 cloves Garlic, 1 tsp Cumin, 100 g Feta, 1 Bread, Olive oil, Salt, Pepper
Stuffed peppers|gefüllte Paprika|4 Bell peppers, 300 g Minced beef, 100 g Rice, 1 Onions, 1 tin Chopped tomatoes, 100 g Grated cheese, Olive oil, Salt, Pepper
Ratatouille||1 Aubergine, 1 Courgettes, 2 Bell peppers, 1 Onions, 2 cloves Garlic, 1 tin Chopped tomatoes, 1 bunch Thyme, 1 Baguette, Olive oil, Salt, Pepper
Oven vegetables|Ofengemüse, roast vegetables, roasted vegetables, Ofengemüse mit Feta|400 g Potatoes, 3 Carrots, 1 Courgettes, 1 Bell peppers, 1 Red onions, 200 g Feta, 1 bunch Rosemary, Olive oil, Salt, Pepper
Potato gratin|Kartoffelgratin, Kartoffelauflauf|700 g Potatoes, 250 ml Cream, 100 ml Milk, 120 g Grated cheese, 1 cloves Garlic, 20 g Butter, Nutmeg, Salt, Pepper
Fried potatoes|Bratkartoffeln, Bauernfrühstück|700 g Potatoes, 100 g Bacon, 1 Onions, 3 Eggs, 1 bunch Chives, Oil, Salt, Pepper
Potato pancakes|Reibekuchen, Kartoffelpuffer|700 g Potatoes, 1 Onions, 2 Eggs, 3 Apples, Flour, Oil, Sugar, Salt
Potatoes with quark|Kartoffeln mit Quark, Pellkartoffeln mit Quark, Pellkartoffeln|700 g Potatoes, 500 g Quark, 1 bunch Chives, 1 Onions, 1 Radishes, Oil, Salt, Pepper
Mashed potatoes|Kartoffelbrei, Kartoffelpüree, mash|600 g Potatoes, 100 ml Milk, 40 g Butter, Nutmeg, Salt
Potato salad|Kartoffelsalat|700 g Potatoes, 1 Onions, 1 jar Pickles, 1 bunch Chives, Vegetable stock, Mustard, Vinegar, Oil, Salt, Pepper
Baked sweet potatoes|gefüllte Süßkartoffel, stuffed sweet potatoes|2 Sweet potatoes, 1 tin Black beans, 1 tin Sweetcorn, 1 Avocados, 150 g Sour cream, 1 Limes, Olive oil, Salt
Asparagus with hollandaise|Spargel mit Kartoffeln, Spargel mit Hollandaise|1000 g Asparagus, 500 g Potatoes, 150 g Ham, 150 g Butter, 2 Eggs, 1 Lemons, Sugar, Salt
Baked salmon|Lachs aus dem Ofen, Ofenlachs, salmon with vegetables, Lachs mit Gemüse|300 g Salmon, 400 g Potatoes, 1 Broccoli, 1 Lemons, 1 bunch Dill, Olive oil, Salt, Pepper
Fish and chips|Fisch und Pommes|400 g White fish, 500 g Chips for the oven, 150 g Peas, 1 Lemons, 50 g Mayonnaise, Flour, Oil, Salt
Fish fingers with mash|Fischstäbchen mit Kartoffelbrei, Fischstäbchen mit Püree|1 pack Fish fingers, 600 g Potatoes, 100 ml Milk, 30 g Butter, 1 pack Frozen spinach, Nutmeg, Salt
Paella||200 g Risotto rice, 200 g Prawns, 200 g Chicken breast, 1 Bell peppers, 100 g Peas, 1 Onions, 2 cloves Garlic, 1 Lemons, 1 tsp Turmeric, Vegetable stock, Olive oil, Salt
Maultaschen with onions|geschmälzte Maultaschen, gebratene Maultaschen|1 pack Maultaschen, 2 Onions, 2 Eggs, 30 g Butter, 1 bunch Chives, Salt, Pepper
Raclette|Raclette Abend, raclette evening|400 g Raclette cheese, 600 g Potatoes, 100 g Ham, 100 g Salami, 150 g Mushrooms, 1 Bell peppers, 1 jar Pickles, 1 tin Sweetcorn, 1 Baguette
Tomato soup|Tomatensuppe|2 tin Chopped tomatoes, 1 Onions, 2 cloves Garlic, 100 ml Cream, 1 bunch Basil, 1 Baguette, Vegetable stock, Olive oil, Sugar, Salt, Pepper
Pumpkin soup|Kürbissuppe|1 Pumpkin, 1 Onions, 2 Carrots, 20 g Ginger, 1 tin Coconut milk, 1 Bread, Vegetable stock, Oil, Salt, Pepper
Potato soup|Kartoffelsuppe|600 g Potatoes, 1 Soup vegetables, 1 Onions, 100 ml Cream, 2 Sausages, Vegetable stock, Nutmeg, Salt, Pepper
Lentil soup|Linsensuppe, Linseneintopf|200 g Lentils, 1 Soup vegetables, 200 g Potatoes, 1 Onions, 2 Sausages, Vegetable stock, Vinegar, Salt, Pepper
Lentils with spätzle|Linsen mit Spätzle, Linsen und Spätzle|200 g Lentils, 400 g Spätzle, 1 Soup vegetables, 1 Onions, 4 Sausages, Vegetable stock, Vinegar, Salt, Pepper
Chicken soup|Hühnersuppe, chicken noodle soup, Nudelsuppe|1 Whole chicken, 1 Soup vegetables, 150 g Pasta, 1 bunch Parsley, Salt, Pepper
Minestrone|vegetable soup, Gemüsesuppe|2 Carrots, 1 Courgettes, 1 Celery, 200 g Potatoes, 1 tin Chopped tomatoes, 100 g Pasta, 1 Onions, 40 g Parmesan, Vegetable stock, Olive oil, Salt, Pepper
Leek and cheese soup|Käse Lauch Suppe, Käselauchsuppe, Lauchsuppe|300 g Minced beef, 2 Leek, 1 Onions, 200 g Cream cheese, 1 Baguette, Vegetable stock, Oil, Salt, Pepper
Caesar salad|Cäsar Salat|1 Lettuce, 250 g Chicken breast, 50 g Parmesan, 2 slices Bread, 3 tbsp Mayonnaise, 1 Lemons, 1 cloves Garlic, Olive oil, Salt, Pepper
Greek salad|griechischer Salat, Bauernsalat, Hirtensalat|1 Cucumber, 300 g Tomatoes, 1 Bell peppers, 1 Red onions, 200 g Feta, 80 g Olives, Olive oil, Vinegar, Oregano, Salt, Pepper
Mixed salad|salad, Salat, gemischter Salat, green salad|1 Lettuce, 1 Cucumber, 200 g Tomatoes, 1 Bell peppers, 1 Carrots, Olive oil, Vinegar, Mustard, Honey, Salt, Pepper
Tomato and mozzarella|caprese, Tomate Mozzarella|300 g Tomatoes, 250 g Mozzarella, 1 bunch Basil, 1 Baguette, Olive oil, Vinegar, Salt, Pepper
Couscous salad|Couscoussalat, tabbouleh, Taboulé|150 g Couscous, 1 Cucumber, 200 g Tomatoes, 1 Bell peppers, 1 bunch Parsley, 1 bunch Mint, 1 Lemons, 100 g Feta, Olive oil, Salt, Pepper
Pancakes|Pfannkuchen, Pancake, Eierkuchen, crêpes|3 Eggs, 300 ml Milk, 1 jar Jam, 1 Apples, 20 g Butter, Flour, Sugar, Salt
Waffles|Waffeln|3 Eggs, 200 ml Milk, 125 g Butter, 1 pack Vanilla sugar, Flour, Sugar, Baking powder, Salt
Kaiserschmarrn|Kaiserschmarren|4 Eggs, 250 ml Milk, 40 g Butter, 1 pack Vanilla sugar, 3 Apples, Flour, Sugar, Salt
Rice pudding|Milchreis|125 g Risotto rice, 600 ml Milk, 1 pack Vanilla sugar, 1 pack Frozen berries, Sugar, Cinnamon, Salt
Porridge|oatmeal, Haferbrei, overnight oats|100 g Oats, 300 ml Milk, 1 Bananas, 100 g Blueberries, Honey, Cinnamon
Scrambled eggs|Rührei, Rühreier|5 Eggs, 50 ml Milk, 1 bunch Chives, 4 slices Bread, 20 g Butter, Salt, Pepper
Omelette|Omelett|5 Eggs, 100 g Mushrooms, 80 g Grated cheese, 100 g Tomatoes, 20 g Butter, Salt, Pepper
Avocado toast|Avocadobrot, avocado bread|2 Avocados, 4 slices Bread, 2 Eggs, 1 Lemons, 100 g Cherry tomatoes, Salt, Pepper
Breakfast|Frühstück, brunch|4 Rolls, 4 Eggs, 100 g Cheese, 100 g Ham, 1 jar Jam, 100 g Butter, 250 g Yoghurt, 250 g Strawberries
Grilled cheese|toasties, cheese toastie, Käsetoast, Hawaii Toast, Toast Hawaii|4 slices Toast, 4 slices Cheese, 2 slices Ham, 20 g Butter
Barbecue|Grillen, Grillabend, bbq|4 Sausages, 2 Steaks, 2 Bell peppers, 1 Courgettes, 200 g Halloumi, 1 Baguette, Ketchup, Mustard`;
