## Proposal for mused-finds
Final Project Proposal — Mused Finds

## 1. The Three Ideas
- Mused Finds: An AI-powered web application for my friend who is building a startup called Mused she is building a platform that brings together carefully curated collections of unique clothing pieces from a wide range of brands. This would make it easier for people to discover distinctive fashion finds they might not come across otherwise. She is overwhelmed, and this would help her save and organize products she discovers across different websites into visual collections.
- The Intro Lab: An AI networking assistant for my friends who are currently applying for jobs, helping them write personalized outreach messages, organize contacts, and manage follow-ups.
- Weather Window: An AI travel assistant for my cousin who enjoys road trips, using weather data and personal preferences to recommend activities, hiking trails, and places to visit.


## 2. Why Not the Other Two
- The Intro Lab: I actually really liked this idea because networking is something my friends and I are currently doing. However, I felt that simply generating outreach messages might be a bit too straightforward, and I wasn't sure what would make users consistently return to the application.
- Weather Window: I thought this could be useful, especially after planning my own road trip, but I felt that it was a bit too specific. It's something someone might use during a trip, rather than regularly throughout the year. 

I ultimately chose mused-finds because I see a real need for it, and I think my friend would genuinely use it frequently while building Mused.

## 3. What I Am Building
I'm building a Pinterest-style web application that helps users organize all the products and unique finds they discover while browsing different websites, instead of keeping dozens of tabs open or saving scattered links in their notes. Users will simply paste a product URL, and the application will automatically retrieve its image, name, and price. AI will then categorize the item into a collection making it easy to keep track of everything they've discovered and find it again when they need it without having to search through so many tabs.

## 4. Who It Is For
I'm building this for my friend, who is currently developing Mused, a fashion platform similar to Revolve, but focused on bringing together carefully curated collections of unique and distinctive pieces from different brands. Her goal is to make it easier for people to discover clothing they wouldn't necessarily come across on traditional shopping websites.

When I was with her and seeing her develop this website, I noticed that she spends a lot of time discovering products across websites like Etsy, Depop, Vinted, Vestiaire Collective, 1stDibs, Instagram, and Zara. The problem is that all these links end up scattered across dozens of open tabs, and it's very difficult to remember those unique pieces. I want to create one place where she can easily save, organize, and revisit all her finds as she builds her collections for Mused, without constantly having to search through endless tabs.

After talking with her, she also saw a purpose for other people: shoppers who want a private place to keep pieces they find. So the app is for her and for any user who creates an account. Everyone has the same abilities (there are no special roles), and a user can share a collection through a public read-only link. I'm building it as a standalone app first, designed so it can be linked or embedded in the Mused website later. See [PRD.md](PRD.md) for the full requirements.

## 5. What the User Does
The user logs into the website and sees her saved products organized into visual boards, similar to Pinterest. When she discovers something she likes, she copies the product URL from the original website and pastes it into My Finds.
The application then attempts to automatically retrieve the product's name, price, and main image. AI identifies which category the product belongs to (one of five: clothing, shoes, bags, accessories, furniture) and adds descriptive tags such as color and style. She can change the category, and can also create her own collections (for example "Spring drop") and move finds between them. She can browse by category, collection, or source site, open a saved product, and click the original link when she's ready to purchase it. There will also be an AI search feature where she can type something like Find the brown vintage boots I saved and the application searches her existing finds using those tags.

## 6. Data
The application will use Supabase for user authentication, database storage, and product images.
It will store:
- The user's account information.
- Product names, prices, categories, AI-generated tags, source site, and original website URLs.
- One main image for each product, stored in Supabase Storage.
- Custom collections and which finds belong to them, plus whether a collection is shared and its share link.
Product information will be retrieved from publicly accessible shopping webpages where possible. A backend function (Supabase Edge Function) will attempt to extract the information, and Claude (with image understanding) will categorize and tag the items and help users search through their finds. The app will be built with Next.js and Supabase.
In principle, the database will allow her to access the same saved products from her phone or laptop.

## 7. Features
1. Automatic product saving: Paste a product URL and automatically retrieve its name, price, and main image where possible.
2. AI categorization and tagging: Automatically sort saved products into five categories (clothing, shoes, bags, accessories, furniture) and add tags like color and style. The user can change them.
3. Pinterest-style boards and collections: Display saved products in visual boards that are easy to browse, filter by category, custom collection, or source site, move finds between collections, and remove them.
4. AI-powered search: Let the user describe a product in their own words and then find a matching piece from their saved finds.
5. Personal account and saved data: Allow the user to create an account, sign in, reset a forgotten password, and access their finds across different devices, with manual entry available when extraction fails.
6. Duplicate detection: If a link is already saved, open the existing find instead of creating a second one.
7. Sharing: Let the user turn a collection into a public read-only link. This is the first feature to move to phase 2 if time is short.

## 8. States and Their Tests
* Not logged in: Check that users cannot access saved collections without logging in.
* Empty collection: Check that a new user sees an empty collection with an option to add products.
* Valid URL: Paste a real product link from each site that I've confirmed works, and check that the real image, name, and price appear. A generated image never counts as a pass.
* Invalid URL: Enter an incorrect link and check that an error message appears.
* Extraction failure: Check that users can manually add product information and upload a photo if automatic extraction fails.
* AI categorization: Save at least 10 different products and check that AI places at least 8 in the correct categories, and that the user can change a category.
* AI failure: Force the AI to fail and check that the product still saves as Uncategorized.
* AI search: Search for a saved item using a description and check that the correct product appears.
* Duplicate link: Paste an already-saved link and check that the existing find opens and no second copy is made.
* Remove and move: Move a find between collections and remove one after confirming.
* Password reset: Use "Forgot password?" and check that the emailed link lets me set a new password.
* Privacy: Check that one user cannot read or change another user's finds, collections, or images.
* Sharing: Check that a shared collection opens without logging in and stops working when sharing is turned off.
* Saved data: Log out and back in, and open the app on a second device, to confirm that all products and collections are still saved.
* User testing: Have my friend test the live application and make at least one change based on her feedback.

## 9. What I Do Not Know Yet
I am unsure whether my application can reliably extract and store product images from third-party platforms such as Depop, Etsy, and Vinted. I did my first technical test, and instead of extracting, it generated a picture of the product. As I continue in this project, I would have to constantly test with different URLs to see if the real Depop listing will display in my application. The app will never use a generated image in place of a real one. If automatic extraction fails, users will upload a product image and type the name and price manually.

Instagram and Zara are also hard or impossible to read automatically, so I expect them to use the manual path. I will test each site and record which ones work, partly work, or are blocked. If blocking is too widespread, I may need a paid page-fetching service.

## 10. Design
The look matches my friend's MUSED 852 brand: wine red and cream, italic serif headings, and spaced capital-letter buttons. Full details (colors, fonts, components, screens) are in [DESIGN.md](DESIGN.md).

## 11. Security and Privacy
Every table and the image storage bucket will use Supabase Row Level Security, so each user can only ever see their own saved finds. The one exception is a collection the owner chooses to share: a backend function will serve only that collection's finds to anyone with its link, and sharing is off by default and can be turned off at any time. API keys for Claude stay in server-side secrets and are never sent to the browser.
