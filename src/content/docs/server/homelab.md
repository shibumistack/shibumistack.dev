# Host from your homelab

This guide shows how to run `shibumi-server` on a Linux machine at home without opening ports on your router.

Any always-on 64-bit Linux machine (`amd64` or `arm64`) works: a refurbished office mini PC (Dell OptiPlex Micro, Lenovo ThinkCentre Tiny, HP EliteDesk Mini), an N100/N150 mini PC, a Raspberry Pi 5 with an NVMe HAT, or an old laptop. Start with at least 4 GB of RAM; 8 GB or more handles several apps comfortably.

## 1. Prepare the Linux box

Install a mainstream Linux distribution such as [Debian](https://www.debian.org/distrib/), then:

1. Create a normal user to own deployments.
2. Enable SSH key login and disable password authentication.
3. Assign the machine a fixed LAN IP (a DHCP reservation in your router is easiest).
4. Install the [host prerequisites](/docs/server/install#prerequisites): Git, Caddy, and rootless Podman with Compose.

## 2. Make it reachable without opening router ports

Set up two outbound tunnels so your home IP stays hidden and carrier-grade NAT is not an issue:

- **Public HTTP/HTTPS traffic:** install [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/) (`cloudflared`) and point it at Caddy's HTTP port. TLS terminates at Cloudflare, and you need no port forwarding or dynamic DNS.
- **SSH and deploys:** install [Tailscale](https://tailscale.com/) on the box and your development machine. Use the Tailscale hostname as your SSH target in `bun ship:setup` so `bun ship` works from anywhere without exposing SSH to the internet.

Opening ports 80 and 443 on your router works, but exposes your home network to scanners and requires dynamic DNS. Prefer a tunnel unless you have dedicated network isolation.

## 3. Install `shibumi-server` and connect a project

Install the server as your deploy user:

```sh
curl -fsSL https://shibumistack.dev/install/server | bash
```

Then follow [Connect project](/docs/server/ship) from your local repo using the box's Tailscale or LAN hostname.

## 4. Keep the box healthy

- Enable automatic security updates (`unattended-upgrades` on Debian or Ubuntu).
- Copy SQLite backups off the box to another machine or cloud storage.
- Put the box and router on a small UPS if your power flickers.

## Further reading

If you are choosing hardware or learning home networking basics (none of the extra stack like Proxmox or NAS is needed here):

- [This Is The ONLY Home Server You Should Buy](https://www.youtube.com/watch?v=PisIPpbMkTc) (Hardware Haven) on used office mini PCs.
- [The Homelab Setup I Wish I Built First](https://www.youtube.com/watch?v=n_QLkVLFdSk) (Tech With Emilio) on setup order.
- [Cheap Homelab Setup for under $100](https://www.youtube.com/watch?v=ubOMgmTQjfs) (Tech With Emilio) on budget builds.
- [EXPOSE your home network to the INTERNET!! (it's safe)](https://www.youtube.com/watch?v=ey4u7OUAF3c) (NetworkChuck) on reverse proxies.
- [How to start a homelab](https://budgethomelab.com/guides/how-to-start-a-homelab/) (Budget Homelab).
- [Ultimate home lab starter stack](https://www.virtualizationhowto.com/2025/12/ultimate-home-lab-starter-stack-for-2026-key-recommendations/) (Virtualization Howto).
- [From mini PC to custom DIY server](https://blog.alexandros.tech/Building-a-Homelab-From-Mini-PC-to-Custom-DIY-Server-Lessons-Learned/).
