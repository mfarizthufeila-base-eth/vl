# Base Wallet

A standalone, read-only wallet dashboard. It uses the browser wallet extension to
request account access and displays the authorized accounts' native ETH balances
on Base. It does not request signatures or send transactions.

Serve this directory over HTTP (wallet extensions generally do not inject their
provider into pages opened as `file://`):

```sh
python3 -m http.server 8000 --directory wallet-dashboard
```

Then open `http://localhost:8000` in a browser with a wallet extension. If the
wallet exposes multiple authorized accounts, the dashboard displays each one.
