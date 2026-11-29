# Round 1 · Activity 1 · Idea

Final draft of the text we submitted in Round 1 (it passed the quality check).

**DawaKhoj: ask your pharmacy where the medicine is**

At a neighbourhood medical store at 8 pm, a customer hands over a prescription with five medicines. The pharmacist or a new helper now has to remember which of hundreds of racks holds each one, whether it is in stock, and which strip expires first. India has lakhs of retail chemists, and most store thousands of products: the same salt under many brands, and look-alike names like Dolo and Dolonex. Finding them depends on one person's memory. When that person is away, customers wait, medicines get reported "out of stock" while they sit on a shelf, and near-expiry strips stay hidden behind new ones until they are wasted.

Pharmacy software exists, and some of it can even store a rack number for each item. But it is built for typing. The pharmacist has to stop, go to the billing computer, type a brand name in English and scroll through results, while holding strips and talking to a customer. Updating a location when stock is moved means more typing, so it rarely happens and the rack data goes stale.

DawaKhoj lets the pharmacist just ask. "Dolo 650 kahan hai?" The app answers aloud: "Rack B3, second shelf, 42 strips, nearest expiry March." "Azithral hai kya?" "Out of stock. Azee 500, same salt, is in rack C1. Please check before substituting." Putting stock away is spoken too: "Crocin Advance, 20 strips, rack C2 mein rakha." The location and quantity update instantly, so the map of the shop stays correct without anyone typing. The pharmacist can also ask "Is mahine kya expire ho raha hai?" or "Kya kam hai?" to get a spoken list of near-expiry and low-stock items, ready for the next distributor order. The app works in Hindi, English and Telugu, including the mixed speech people actually use. It understands brand names as they are pronounced at the counter, not just as they are spelled.

Why voice is the right way in: in a pharmacy, both hands and both eyes are already busy with strips, prescriptions and the customer. A spoken question takes two seconds and a spoken answer needs no screen, so the pharmacist can keep walking to the rack. Voice also removes the English-spelling barrier for helpers who know medicines by sound, and it makes keeping locations current a part of the work, not extra data entry.

Under the hood, speech-to-text tuned for Indian languages and a medicine-name dictionary feed a language model that turns each sentence into a lookup or a stock update. Quantities, locations and expiry dates live in a normal database and are calculated in code, so the answers are exact. Any substitute suggestion is shown only as same-salt information, and the decision always stays with the pharmacist.

Our goal: in any pharmacy, anyone behind the counter should find any medicine in seconds, just by asking.

