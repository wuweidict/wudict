---
title: Access from other devices
description: Use a wudict server from other devices on your network - listen address, access key, host names, deletion and import limits.
---

# Access from other devices

By default wudict listens on `127.0.0.1` and only the machine it runs on can
reach it.

## Listen on the network

Set the listen address to `0.0.0.0` in one of two ways, then restart wudict:

``` toml title="wudict.toml"
SERVER_IP = "0.0.0.0"
```

``` sh title="command line"
wudict --ip 0.0.0.0
```

## Access key

On a network address, every request needs the access key
([`AUTH`](reference/configuration.md#auth) `auto`). Exceptions: the three
read-only endpoints for browser extensions (`/api/dicts`, `/api/search`,
`/res/`).

1.  On the server machine, run `wudict token`. It prints a link such as
    `http://192.168.1.20:6888/?k=<key>`.
2.  Open the link once in the browser on the other device. The browser keeps
    the key as a cookie.

- A program sends the key in a header: `Authorization: Bearer <key>`.
- `wudict token -rotate` replaces the key. Every device then needs the new
  link.
- The key is stored in `~/.wudict/token`, or `~/.local/state/wudict/token` on
  Linux. [`AUTH_TOKEN`](reference/configuration.md#auth_token) supplies it
  from elsewhere.

!!! warning "AUTH = off"

    With `AUTH = "off"` on a network address, anyone who can reach the port can
    read your library, your settings and your folder names, and import
    dictionaries.

## Host names

wudict accepts requests to an IP address, to `localhost` and to a host name set
as [`SERVER_IP`](reference/configuration.md#server_ip-and-server_port). To reach
the server through another host name, e.g. behind a reverse proxy, list the
name in [`TRUSTED_HOSTS`](reference/configuration.md#trusted_hosts):

``` toml
TRUSTED_HOSTS = ["wudict.lan"]
```

## Deleting and importing

-   Deleting dictionaries from another device needs
    [`ALLOW_REMOTE_DELETE = "1"`](reference/configuration.md#allow_remote_delete).
-   [`IMPORT_URL_HOSTS`](reference/configuration.md#import_url_hosts) limits the
    hosts the server downloads dictionaries from at a client's request.

## Android

The FOSS build has *Settings → Reachable from other devices (testing only)*. It
applies while the app is on screen, on the network it started on. It does not
require the access key.

## Browser extension on another device

[wudict Hover](extension.md) uses only the three read-only endpoints and needs
no access key: set the server's address in its options.
