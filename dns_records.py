import ipaddress

import dns.exception
import dns.resolver
import dns.reversename


def get_dns_records(domain, timeout=3):
    """Query common public DNS records; failed or absent records are empty lists."""
    record_types = ("A", "AAAA", "MX", "NS", "TXT", "CNAME", "SOA", "DNSKEY")
    results = {}
    errors = {}

    def query(name, record_type):
        try:
            return [str(answer) for answer in dns.resolver.resolve(name, record_type, lifetime=timeout)]
        except (dns.resolver.NoAnswer, dns.resolver.NXDOMAIN, dns.resolver.NoNameservers, dns.exception.Timeout):
            return []
        except Exception as exc:
            errors[record_type] = type(exc).__name__
            return []

    for record_type in record_types:
        results[record_type] = query(domain, record_type)

    results["DMARC"] = query(f"_dmarc.{domain}", "TXT")
    try:
        address = ipaddress.ip_address(domain)
        results["PTR"] = query(dns.reversename.from_address(str(address)), "PTR")
    except ValueError:
        results["PTR"] = []

    if errors:
        results["errors"] = errors
    return results
