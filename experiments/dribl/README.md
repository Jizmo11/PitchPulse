# Offline HTML fixture experiment
Run python experiments/dribl/parser.py saved-public-page.html.
Run python -m unittest discover -s experiments/dribl for synthetic tests.
No live requests, credentials, browser automation or production integration.
Generic table parser only; real Dribl markup has not been verified. Empty output may mean JavaScript-rendered content or unsupported markup, not absence of fixtures. Dates and scores are raw strings. Deduplication is within one import only. Use authorised public samples without personal details. Do not commit real exports.
