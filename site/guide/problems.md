# Common problems

## No reviews arrive

- **Check the country.** The App Store has separate reviews for each country. The country is chosen when you add the app; to change it, remove the app and add it again.
- **The app may have few reviews.** The first fetch takes everything the stores show. Later ones look back as many days as you chose in the app's settings.
- **Wait a little.** The stores sometimes refuse requests that come too quickly.

## “The AI is very busy”

Your provider refused the request, usually because a free key reached its limit. Nothing is lost: reviews wait and are analyzed on the next try.

## Some reviews have no summary or suggestions

They were fetched before an AI was connected, so they only have keyword labels. When you connect one, they are analyzed again right away.

## I forgot the password

There is no recovery. Close VoCus, open `app.json` in [your data folder](./privacy#where-it-is) and delete the `password` entry.

## New reviews are not fetched on their own

VoCus only does this while it is running.

## The desktop app does not open

See the note about unsigned apps in [Getting started](./getting-started#as-a-desktop-app).
