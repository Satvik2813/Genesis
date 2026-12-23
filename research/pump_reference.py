#!/usr/bin/env python3
"""Numerical reference for the first pump under forced Clear weather.

It uses the same published equations as the engine but a different calculation.
Temperature is the closed-form convolution of the light input, and delivery is
the running maximum of the pressure margin since the last tick below the reset
temperature (the v1 refill convention). The engine instead updates both one tick at a time.

This checks arithmetic, not physics. Python standard library only.
"""
import argparse
import csv
import math
import sys

DAY = 144
START_TICK = 48  # The world starts at hour 8.
AMBIENT, GAIN, RATE = 295.0, 115.0, 0.24
RESET = 309.0
RATIO = 96.0 / 111.0
START_WATER, EVAPORATION = 8.0, 0.018
DWELL = 8


def sunlight(tick):
    hour = ((tick + START_TICK) % DAY) / 6
    return max(0.0, math.sin(math.pi * (hour - 6) / 12))


def is_exposed(mode, tick, dwell):
    return mode == "sun" or (mode == "cycle" and (tick // dwell) % 2 == 0)


def solve(mode, ticks, dwell=DWELL):
    """Return (tick, light, exposed, temperature, delivered, water) rows."""
    light = [sunlight(t) for t in range(ticks + 1)]
    exposed = [is_exposed(mode, t, dwell) for t in range(ticks + 1)]
    drive = [GAIN * light[t] if exposed[t] else 0.0 for t in range(ticks + 1)]
    temp = [
        AMBIENT + math.fsum(RATE * (1 - RATE) ** (n - k) * drive[k] for k in range(1, n + 1))
        for n in range(ticks + 1)
    ]

    rows, finished, evaporated = [], [], []
    reset, episode = 0, 0.0
    for n in range(1, ticks + 1):
        if temp[n] < RESET:
            finished.append(episode)
            reset = n
        margins = [
            4 * (temp[m] / temp[reset] * RATIO - 1)
            for m in range(reset + 1, n + 1) if exposed[m]
        ]
        episode = max([0.0, *margins])
        delivered = math.fsum([*finished, episode])
        evaporated.append(EVAPORATION * light[n])
        water = START_WATER - math.fsum(evaporated) - delivered
        if water <= 0.0001 or episode >= 4:
            raise ValueError(f"tick {n}: reservoir or stroke limit reached; reference not valid")
        rows.append((n, light[n], int(exposed[n]), temp[n], delivered, water))
    return rows


def positive(text):
    value = int(text)
    if value < 1:
        raise argparse.ArgumentTypeError("must be at least 1")
    return value


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--mode", choices=("sun", "shade", "cycle"), default="cycle")
    parser.add_argument("--ticks", type=positive, default=DAY)
    parser.add_argument("--dwell", type=positive, default=DWELL,
                        help="ticks per light or shade phase in cycle mode (engine: 8)")
    args = parser.parse_args()
    try:
        rows = solve(args.mode, args.ticks, args.dwell)
    except ValueError as error:
        sys.exit(f"Error: {error}")
    writer = csv.writer(sys.stdout, lineterminator="\n")
    writer.writerow(("tick", "light", "exposed", "temperature", "delivered", "water"))
    writer.writerows(rows)


if __name__ == "__main__":
    main()
