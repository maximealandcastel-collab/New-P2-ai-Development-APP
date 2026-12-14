"""Validate release origin and record exactly what CI is about to build."""
import argparse
import datetime
import ipaddress
import json
import os
import pathlib
import subprocess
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

def verify_billing_environment(origin, expected, fetch=None):
    expected_name = {'sandbox': 'Sandbox', 'production': 'Production'}[expected]
    if expected == 'sandbox' and urlparse(origin).hostname in (
        'p2pfitechai.com', 'www.p2pfitechai.com', 'fit-tech-ai.replit.app',
    ):
        raise ValueError('TestFlight sandbox testing must not use the live backend')
    if fetch is None:
        def fetch(url):
            with urllib.request.urlopen(url, timeout=15) as response:
                return json.load(response)
    status = fetch(origin + '/api/v1/iap/apple/environment')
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
    billing = verify_billing_environment(origin, args.iap_environment)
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
