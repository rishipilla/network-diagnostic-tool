import urllib.request
import urllib.error
import time


# ============================================================
# SAFE HTTP HEADERS
# ============================================================

SAFE_HEADERS = [
    "Server",
    "Content-Type",
    "Content-Length",
    "Cache-Control",
    "Strict-Transport-Security",
    "X-Frame-Options",
    "X-Content-Type-Options",
    "Referrer-Policy",
    "Permissions-Policy",
    "Content-Security-Policy",
    "Alt-Svc",
    "Content-Encoding",
    "Connection"
]


class TrackingRedirectHandler(urllib.request.HTTPRedirectHandler):
    def __init__(self):
        super().__init__()
        self.chain = []

    def redirect_request(self, request, response, code, message, headers, new_url):
        self.chain.append({"status": code, "url": new_url})
        return super().redirect_request(request, response, code, message, headers, new_url)


# ============================================================
# EXTRACT SAFE HEADERS
# ============================================================

def extract_safe_headers(headers):
    """
    Extract selected HTTP response headers.

    Only diagnostic/security-relevant headers are returned.
    Sensitive session/authentication headers are excluded.
    """

    result = {}

    for header in SAFE_HEADERS:

        value = headers.get(header)

        if value is not None:

            result[header] = value

    return result


# ============================================================
# HTTP / HTTPS CHECK
# ============================================================

def check_http(domain, secure=False, timeout=5):
    """
    Check an HTTP or HTTPS endpoint.

    Parameters:
        domain  : Target domain
        secure  : False = HTTP
                  True  = HTTPS

    Returns:
        Dictionary containing:
        - status
        - reason
        - response time
        - safe headers
    """

    protocol = (
        "https"
        if secure
        else "http"
    )

    url = f"{protocol}://{domain}"

    try:

        # ----------------------------------------------------
        # Start timer
        # ----------------------------------------------------

        start = time.perf_counter()


        # ----------------------------------------------------
        # Create request
        # ----------------------------------------------------

        request = urllib.request.Request(

            url,

            headers={
                "User-Agent":
                    "NetworkDiagnosticTool/5.2"
            }

        )


        # ----------------------------------------------------
        # Send request
        # ----------------------------------------------------

        redirect_handler = TrackingRedirectHandler()
        opener = urllib.request.build_opener(redirect_handler)
        response = opener.open(request, timeout=timeout)


        # ----------------------------------------------------
        # Stop timer
        # ----------------------------------------------------

        end = time.perf_counter()


        response_time = (
            end - start
        ) * 1000


        # ----------------------------------------------------
        # Extract safe headers
        # ----------------------------------------------------

        headers = extract_safe_headers(
            response.headers
        )


        # ----------------------------------------------------
        # Build result
        # ----------------------------------------------------

        result = {

            "status":
                response.status,

            "reason":
                response.reason,

            "time":
                response_time,

            "headers":
                headers,
            "final_url": response.geturl(),
            "redirected": response.geturl() != url,
            "redirect_chain": redirect_handler.chain,
            "content_type": response.headers.get("Content-Type"),
            "cookies": [
                ";".join(part.strip() for part in header.split(";")[1:])
                for header in response.headers.get_all("Set-Cookie", [])
            ]

        }


        # ----------------------------------------------------
        # Close connection
        # ----------------------------------------------------

        response.close()


        return result


    # ========================================================
    # HTTP ERROR
    # ========================================================

    except urllib.error.HTTPError as e:

        return {

            "status":
                e.code,

            "reason":
                e.reason,

            "time":
                None,

            "headers":
                extract_safe_headers(
                    e.headers
                ),
            "final_url": e.geturl(),
            "redirected": e.geturl() != url,
            "redirect_chain": getattr(locals().get("redirect_handler"), "chain", []),
            "content_type": e.headers.get("Content-Type") if e.headers else None

        }


    # ========================================================
    # GENERAL ERROR
    # ========================================================

    except Exception as e:

        return {

            "status":
                None,

            "reason":
                str(e),

            "time":
                None,

            "headers":
                {},
            "final_url": None,
            "redirected": False,
            "redirect_chain": [],
            "content_type": None

        }
