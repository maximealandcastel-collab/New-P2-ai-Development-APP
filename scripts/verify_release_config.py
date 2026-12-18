"""Validate release origin and record exactly what CI is about to build."""
import argparse
import datetime
import ipaddress
import json
import os
import pathlib
import subprocess
import ssl
import sys
import time
import urllib.error
import urllib.request
from urllib.parse import urlparse

def validate_origin(value):
    uri = urlparse(value)
    if uri.scheme != 'https' or not uri.hostname or uri.username or uri.password or uri.query or uri.fragment or uri.path not in ('', '/'):
        raise ValueError('Use a permanent HTTPS origin without credentials, path or query')
    if uri.hostname == 'localhost' or uri.hostname.endswith(('.localhost', '.local', '.replit.dev')):
        raise ValueError('Development hosts cannot be released')
    try:
        ipaddress.ip_address(uri.hostname)
    except ValueError:
        return uri.geturl().rstrip('/')
    raise ValueError('Use the permanent production domain, not an IP address')

def fetch_environment(url):
    # Allow a sleeping deployment to start. Only retry transient GET failures.
    for attempt, delay in enumerate((3, 8, None), start=1):
        try:
            with urllib.request.urlopen(url, timeout=45) as response:
                if response.status != 200:
                    raise ValueError(f'Expected HTTP 200, got {response.status}')
                return json.load(response)
        except urllib.error.HTTPError as exc:
            exc.close()
            if exc.code not in (408, 429, 500, 502, 503, 504):
                raise ValueError(f'Apple environment endpoint returned HTTP {exc.code}') from exc
            reason = f'HTTP {exc.code}'
        except urllib.error.URLError as exc:
            if isinstance(exc.reason, ssl.SSLError):
                raise ValueError('TLS verification failed for billing endpoint') from exc
            reason = str(exc.reason)
        except (TimeoutError, ConnectionError) as exc:
            reason = str(exc) or type(exc).__name__
        if delay is None:
            raise ValueError(f'Billing endpoint unavailable after {attempt} attempts ({reason}). '
                             'Check the configured origin and backend deployment logs.')
        print(f'Billing check {attempt}/3 failed ({reason}). Retrying in {delay}s.',
              file=sys.stderr, flush=True)
        time.sleep(delay)


def verify_billing_environment(origin, expected, fetch=None):
    expected_name = {'sandbox': 'Sandbox', 'production': 'Production'}[expected]
    if expected == 'sandbox' and urlparse(origin).hostname in (
        'p2pfitechai.com', 'www.p2pfitechai.com', 'fit-tech-ai.replit.app',
    ):
        raise ValueError('TestFlight sandbox testing must not use the live backend')
    if fetch is None:
        fetch = fetch_environment
    status = fetch(origin + '/api/v1/iap/apple/environment')
    if not isinstance(status, dict):
        raise ValueError("Expected a JSON object from the billing endpoint")
    isolation = 'dedicated-sandbox' if expected == 'sandbox' else 'live'
    if (status.get('appleEnvironment') != expected_name or
        status.get('billingIsolation') != isolation or
        status.get('bundleId') != 'com.p2pfittech.ai' or
        (expected == 'sandbox' and status.get('lifecycleReady') is not True)):
        raise ValueError('Backend Apple billing environment is not ready or does not match this build')
    return expected_name

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--origin')
    parser.add_argument('--build', type=int)
    parser.add_argument('--iap-environment', choices=['sandbox', 'production'], required=True)
    parser.add_argument('--check-only', action='store_true')
    parser.add_argument('--print-origin', action='store_true')
    args = parser.parse_args()
    candidate = args.origin or os.environ.get(
        'IAP_SANDBOX_API_ORIGIN' if args.iap_environment == 'sandbox' else 'API_ORIGIN', '')
    if not candidate:
        parser.error('Configure IAP_SANDBOX_API_ORIGIN for an isolated TestFlight backend, or API_ORIGIN for production')
    origin = validate_origin(candidate)
    if args.print_origin:
        print(origin)
        raise SystemExit(0)
    print(f'Checking Apple billing ({args.iap_environment}) on {urlparse(origin).hostname}',
          file=sys.stderr, flush=True)
    try:
        billing = verify_billing_environment(origin, args.iap_environment)
    except ValueError as exc:
        parser.exit(1, f'Billing verification failed: {exc}\n')
    if args.check_only:
        print('Apple billing environment verified:', billing)
        raise SystemExit(0)
    if not args.build or args.build <= 0:
        parser.error('Build number must be positive')
    commit = subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip()
    output = pathlib.Path('build/release-manifest.json')
    output.parent.mkdir(exist_ok=True)
    output.write_text(json.dumps({'commit': commit, 'apiOrigin': origin, 'buildNumber': args.build,
        'bundleId': 'com.p2pfittech.ai', 'version': '5.1.0', 'flutter': '3.41.4',
        'appleBillingEnvironment': billing,
        'createdAt': datetime.datetime.now(datetime.timezone.utc).isoformat()}, indent=2)+'\n')
    print('Release configuration recorded:', output)
