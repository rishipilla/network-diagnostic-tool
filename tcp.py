import socket
import time
import errno


def check_port(ip, port, timeout=2):
    """
    Check whether a TCP port is reachable.
    """

    sock = socket.socket(
        socket.AF_INET,
        socket.SOCK_STREAM
    )

    sock.settimeout(timeout)

    try:

        start = time.perf_counter()

        result = sock.connect_ex(
            (ip, port)
        )

        end = time.perf_counter()

        connection_time = (
            end - start
        ) * 1000

        if result == 0:

            return {
                "status": "OPEN",
                "time": connection_time,
                "response_time_ms": round(connection_time, 2)
            }

        if result in (getattr(errno, "ECONNREFUSED", -1), 10061):
            status = "CLOSED"
        elif result in (getattr(errno, "ETIMEDOUT", -1), getattr(errno, "EHOSTUNREACH", -1), getattr(errno, "ENETUNREACH", -1), 10060, 10065):
            status = "FILTERED/UNKNOWN"
        else:
            status = "UNKNOWN"

        return {
            "status": status,
            "time": connection_time,
            "response_time_ms": round(connection_time, 2)
        }

    except socket.error:

        return {
            "status": "ERROR",
            "time": None,
            "response_time_ms": None
        }

    finally:

        sock.close()
