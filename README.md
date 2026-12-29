# 365 TV

Open `index.html` in a browser, or put this whole folder on the hotel's web server and point the TVs at it. There is nothing to install or build.

## Where to drop your files

| What | Where |
|---|---|
| Your `HOTEL TV` image folders | `assets/`, keeping the folder names: `assets/Movies/Movies_01.jpg`, `assets/Stand-Up Comedy/StandUp_Comedy_01.jpg`, and so on. All 110 are already in place, so only replace what you want to change. |
| Room video | `assets/videos/room-walkthrough.mp4` (also plays on the welcome screen) |
| Conferencing video | `assets/videos/conferencing-walkthrough.mp4` |
| Restaurant video | `assets/videos/restaurant-walkthrough.mp4` |

Until a walkthrough video is added, its button plays a timed photo walkthrough. A missing picture shows a styled placeholder.
Save videos as MP4 (H.264), 1080p, ideally under 30 MB for the welcome video.

## Changing content

Everything is in `data/mockData.js`: guest name and room, Wi-Fi, titles, synopses, menu, prices, tours, cars and starting telemetry.
To make a title play a real film, add `video: "assets/videos/my-film.mp4"` to it. Any image or video can also be a full web address.
A normal Google Drive sharing link will not work as an image address; use local files.

## Plan My Stay

Everything is in `data/mockData.js`: `stay` (arrival date, number of days, guests), `activities` (times, prices, limits, pictures) and `stayStyles` (the suggested days).
Set `stay.arrive` to the guest's arrival date, for example "2026-12-28". While it is empty, the stay starts today and the guest can change its length.
"Publish for a quote" shows a QR code that opens WhatsApp to the hotel number with the plan written out. The guest presses send. Long plans use two codes.
"Send to my phone" opens WhatsApp so guests can save the plan to themselves. The code opens `plan.html` with their plan and pictures.
Activity prices are guide prices, and none of the prices, times or limits have been checked against real suppliers.

## Live site, logins and activity log

The website is on Vercel, which updates it whenever this repository changes. `api/proxy.js` passes `/api/...` to the back end with the visitor's IP address and rough place.
The back end (`backend/index.mjs`) runs as the function `tv365` in the Neon project `365-tv`, beside its database (`backend/schema.sql`). Changing the copy here does not change the running one: deploy it to Neon. Neon supplies the database password, so it is never in this repository.
1. A visitor registers. Their details are saved and they also send them on WhatsApp.
2. Open Backstage (first screen, or add `#admin` to the address). Press Give a code, then Send on WhatsApp. The visitor chooses Enter my code and types the 4 digits. A spare code handed out by hand also works: the person appears as Tester plus the code, or under their own name if they registered in the same browser.
3. Activity shows pages, presses, films, requests, IP address, rough place and device. Devices lists each log-in. The log downloads as a spreadsheet file.
Ten wrong codes from one address pause it for 15 minutes. Four digits suit a test run, not private guest data. What people type is never logged. Logs are deleted after 180 days, and testers are told about logging before they register. Deleting a tester deletes their activity too.
For hotel TVs with no login, set `required: false` in `data/access.js`.

## Conferences

`data/conferences.js` holds the events. All of them are samples with rolling test dates. For a real event set `sample: false` and real dates such as `days: ["2027-03-14"]`. `code` is the delegate code: it marks a sign-up as accepted and unlocks the vouchers. Agendas, passes and used vouchers are saved on that TV only.

## Flights

The boards for Victoria Falls, Harare (Robert Gabriel Mugabe) and Bulawayo (Joshua Mqabuko Nkomo) are in `data/flights.js`.
They show real scheduled times collected on 28 December 2026 for one holiday week, repeated by weekday. This is a timetable, not live information: it cannot know about delays, cancellations or gates. After 28 days the board warns guests that the timetable is old, so refresh the file and change `collected`.
For live boards, set `feed` to a web address on your own server that returns a JSON list, read every two minutes. Keep any paid flight-data key on that server, never in this folder. Each flight looks like this:
`{ "airport": "VFA", "dir": "D", "date": "2026-12-28", "time": "15:00", "flight": "FN 8004", "place": "Harare", "code": "HRE", "airline": "Fastjet", "status": "Delayed", "est": "15:40" }`
`dir` is D for departures or A for arrivals. `status` can be On time, Check-in, Boarding, Delayed, Cancelled, Departed or Landed. If the feed stops for 15 minutes, the board goes back to the timetable.
`home` is the airport nearest the lodge. `beforeDomestic`, `beforeInternational` and `driveMinutes` set the "be at the airport by" and transfer times; check them with your airlines and driver. On a slow TV set `flap: false`.

## Watch page layouts

Watch has a layout switch: 1 Variety, 2 Magazine, 3 Guide (or press 1, 2 or 3). When you have chosen, open `data/mockData.js`, set `watchLayout` to that number and `layoutPicker` to `false` so guests do not see the switch.
`watchLayouts` sets the style of each category, so you can mix them: poster, ranked, cinema, accordion, mosaic, spotlight, circles, wide.
`watchFeatured` is the list of featured titles. The first one opens full screen. Give a title a `video` and it plays behind the page.

## Remote and keyboard

Arrows move, Enter selects, Esc or Backspace goes back, Space plays and pauses. LG and Samsung Back keys are supported in the code but have not been tried on a real TV.

## Before guests use it

Prices, allergens, capacities, times and the Wi-Fi password are samples. Check them all.
Room service orders are sent by the guest: the TV shows a QR code, the guest scans it, and WhatsApp opens on their phone with the order addressed to the hotel number. They must press send. The TV cannot tell whether they did.
The hotel number is `whatsapp.number` in `data/mockData.js` (digits only, country code first).
Other requests (towels, tours, transfers and so on) are saved on that TV only and do not reach staff yet. Hotel Health is a simulation.

## Side menu

Press Left from the edge of a page, or M, to reach the Fold Menu. The X folds it into an icon. "End my stay" clears that TV for the next guest.
If the moving light on Hotel Health is slow on an older TV, set `waterShimmer: false` in `data/mockData.js`.
