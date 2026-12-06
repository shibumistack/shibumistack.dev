# Host from your homelab

A homelab is any computer at home that stays on: a mini PC on a shelf, a Raspberry Pi behind the router, or an old laptop with the lid closed. `shibumi-server` treats it the same as a rented VPS. If it runs Linux and has SSH, every page in this section works unchanged.

Hardware you already own costs nothing per month, a used mini PC pays for itself in a year, and your data stays at home. The trade-off is that you handle reachability yourself. Here is the clean way to do it without opening ports on your router.

## Pick the hardware

Any 64-bit Linux machine works (both `amd64` and `arm64` are supported). 4 GB of RAM is enough to start; 8 GB+ is comfortable for several apps.

- **Used office mini PC** (Dell OptiPlex Micro, Lenovo ThinkCentre Tiny, HP EliteDesk Mini): quiet, 10 to 15 W idle, often under €150 refurbished.
- **New N100 or N150 mini PC**: same footprint, with a warranty.
- **Raspberry Pi 5 with NVMe HAT**: handles a handful of Bun apps easily.
- **Old laptop**: free, with a built-in battery backup.

## Prepare the box

Install a mainstream Linux distro such as [Debian](https://www.debian.org/distrib/):

1. Create a normal user to own deployments.
2. Enable SSH key login and disable password auth.
3. Give the box a fixed LAN IP (a DHCP reservation in your router is easiest).
4. Install the [host requirements](/docs/server/install): Git, Caddy, and rootless Podman with Compose.

## Make it reachable (zero open ports)

- **Public traffic: [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/).** `cloudflared` dials out from your box to Cloudflare, so you open no ports, need no dynamic DNS, and never expose your home IP. It also works behind carrier-grade NAT. Point the tunnel at Caddy's HTTP port (TLS terminates at Cloudflare).
- **SSH and deploys: [Tailscale](https://tailscale.com/).** Gives the box a private address reachable from your laptop anywhere, so `bun ship` works from a coffee shop without exposing SSH to the internet. Use the Tailscale hostname as your SSH target in `bun ship:setup`.

Opening ports 80 and 443 on your router works, but exposes your home network to scanners and requires dynamic DNS. Stick with a tunnel unless you have a specific reason and proper network isolation.

## Install and ship

From here, it is just another Linux server:

```sh
curl -fsSL https://shibumistack.dev/install/server | bash
```

Then run `bun ship:setup` from your project using the box's Tailscale or LAN hostname. See [Install server](/docs/server/install) and [Connect project](/docs/server/ship).

## Keep it healthy

- Enable automatic security updates (`unattended-upgrades` on Debian/Ubuntu).
- Copy SQLite backups off the box to another machine or cloud storage.
- Put the box and router on a small UPS if your power flickers.

## Further reading

Videos:

- [This Is The ONLY Home Server You Should Buy](https://www.youtube.com/watch?v=PisIPpbMkTc) (Hardware Haven) on used office mini PCs.
- [The Homelab Setup I Wish I Built First](https://www.youtube.com/watch?v=n_QLkVLFdSk) (Tech With Emilio) on setup order.
- [Cheap Homelab Setup for under $100](https://www.youtube.com/watch?v=ubOMgmTQjfs) (Tech With Emilio) on budget builds.
- [EXPOSE your home network to the INTERNET!! (it's safe)](https://www.youtube.com/watch?v=ey4u7OUAF3c) (NetworkChuck) on reverse proxies.

Guides:

- [How to start a homelab](https://budgethomelab.com/guides/how-to-start-a-homelab/) (Budget Homelab)
- [Ultimate home lab starter stack](https://www.virtualizationhowto.com/2025/12/ultimate-home-lab-starter-stack-for-2026-key-recommendations/) (Virtualization Howto)
- [From mini PC to custom DIY server](https://blog.alexandros.tech/Building-a-Homelab-From-Mini-PC-to-Custom-DIY-Server-Lessons-Learned/)

None of the extra stack in those guides (Proxmox, NAS, media servers) is needed here: plain Linux plus `shibumi-server` is enough.
