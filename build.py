#!/usr/bin/env python3
"""Build the D.S. Design Sense LLP website.

Page bodies live in src/pages/*.html (and src/pages/work/*.html). Each starts
with a small header comment:

    <!--
    title: About
    description: One sentence for search results.
    nav: about
    sheet: A-02
    -->

This script wraps every body in the shared chrome (banner, menus, footer and
scripts), expands the {{ ... }} blocks listed below, fixes relative paths for
pages inside work/, adds image sizes and srcsets, writes the result to
Website/, and then checks links, anchors and banned words.

    {{projects all}}         every client project, filterable by sector
    {{projects <slug>}}      the projects of one sector
    {{sectors}}              the nine sector cards
    {{clients}}              a marquee of client and project names

The nine sector pages (work/<slug>.html) are generated from SECTORS below.

Run:  python3 build.py
"""
from __future__ import annotations

import hashlib
import time
import json
import re
import sys
from html import escape
from pathlib import Path

HERE = Path(__file__).resolve().parent
SRC = HERE / 'src' / 'pages'
OUT = HERE / 'Website'

SITE = {
    'name': 'D.S. Design Sense LLP',
    'tagline': 'Architects | Interior Designers | Project Managers',
    'phone': '+91 129 419 9722',
    'phone_href': 'tel:+911294199722',
    'email': 'info@designsense.co.in',
    'address': ['D.S. Towers, 1st Floor', '11/7 Mile Stone, Delhi–Mathura Road', 'Faridabad 121003, Haryana, India'],
    # the parent company's own website: linked from the banner, the menu, the footer and the Studio page
    'parent': 'https://techmines.github.io/dsdoors/',
}

OUTLINK = '<svg class="out" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 9 9 3M4 3h5v5" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>'


def parent_link(cls: str, top: str = 'Our parent company') -> str:
    return (f'<a class="sister {cls}" href="{SITE["parent"]}" data-sister>'
            f'<img class="sis-logo" src="assets/dsdoors-mark.svg" alt="" width="100" height="100">'
            f'<span><small>{top}</small><strong>D.S. Doors India Ltd.</strong></span>{OUTLINK}</a>')

NAV = [
    ('index', 'Home', 'index.html'),
    ('about', 'Studio', 'about.html'),
    ('portfolio', 'Work', 'portfolio.html'),
    ('services', 'Services', 'services.html'),
    ('speciality', 'Vaastu & craft', 'speciality.html'),
    ('explore', 'Explore 3D', 'explore.html'),
    ('contact', 'Contact', 'contact.html'),
]

# The walk through the site, one drawing sheet to the next.
JOURNEY = [
    ('index', 'A-01', 'The first sheet', 'Back to the beginning'),
    ('about', 'A-02', 'Studio', 'Who we are, since 2001'),
    ('portfolio', 'A-05', 'Work', 'Projects across nine sectors'),
    ('services', 'A-03', 'Services', 'Six services, one studio'),
    ('speciality', 'A-04', 'Vaastu & craft', 'Vaastu, styles and materials'),
    ('explore', 'A-06', 'Explore 3D', 'Walk through the concept house'),
    ('contact', 'A-07', 'Contact', 'Draw your brief, visit the studio'),
]


def next_sheet(current: str, rel: str) -> str:
    keys = [j[0] for j in JOURNEY]
    if '/' in rel or current not in keys:
        return ''
    nxt = JOURNEY[(keys.index(current) + 1) % len(JOURNEY)]
    href = dict((k, h) for k, _l, h in NAV)[nxt[0]]
    return (f'<nav class="next-sheet" aria-label="Next page"><div class="wrap"><a href="{href}">'
            f'<span class="mono">Next</span><strong>{e(nxt[2])}</strong><em>{e(nxt[3])}</em>'
            f'<span class="ns-arr" aria-hidden="true">{ARROW}</span></a></div></nav>')

# ---------------------------------------------------------------------------
# The nine sectors, every project the firm lists on its own website, and the photo-led
# projects from the studio's own photographs (captions describe only what each photo shows).
# Wording follows the firm's published project notes, lightly edited.
# ---------------------------------------------------------------------------
SECTORS = [
    dict(slug='residential-interiors', no='01', name='Residential interiors', short='Interiors',
         line='Rooms that carry a clear sense of purpose and belonging.',
         intro='Total interiors for family homes: drawing rooms, family lounges, kitchens, bedrooms and puja rooms, usually with several options for each room so a family can compare and choose.',
         consider=['Space planning around how the family lives', 'False ceilings, lighting and wall panelling', 'Furniture, upholstery and soft furnishings', 'Marble, wooden flooring and tiles'],
         images=[('classical-lobby-stair.jpg', 'Sachdeva Residence, New Delhi: the stair hall'),
                 ('clients/jain-2.jpg', 'Jain Residence, Najafgarh: the dining room'),
                 ('interior-living-brass-1.jpg', 'Aggarwal Residence, Bhopal: drawing room with brass panels, 3D concept'),
                 ('drawing-room-jali.jpg', 'Private Residence, Faridabad: drawing room with a teak-framed arch, 3D concept')]),
    dict(slug='residential-architecture', no='02', name='Residential architecture', short='Architecture',
         line='Homes shaped by setting, light and everyday life.',
         intro='Independent homes and farmhouses designed from the plot up: site and Vaastu planning, floor plans for every level, elevations with every material called out, 3D views and working drawings.',
         consider=['Site, boundary and Vaastu-led planning', 'Floor plans with furniture laid out', 'Elevations with materials called out', '3D views from the front, side and corner'],
         images=[('clients/bhopal-1.jpg', 'Verma Residence, Gurgaon: stone and timber elevation at dusk, 3D concept'),
                 ('residence-corner.jpg', 'Private Residence, Faridabad: corner view, 3D concept'),
                 ('pitampura-elevation.jpg', 'Residence in Pitampura, New Delhi: street elevation at night, 3D concept'),
                 ('clients/pranav-farmhouse-1.jpg', 'Pranav Farmhouse, Gurgaon: the farmhouse on its lawns')]),
    dict(slug='housing', no='03', name='Housing & residential', short='Housing',
         line='Considered planning for places shared by many households.',
         intro='Group housing and family residences across India and in the UK, from layouts and shared amenities to new elevations for existing sites.',
         consider=['Housing layouts and unit planning', 'Shared amenities and circulation', 'New elevations for existing buildings', 'Coordination with consultants on site'],
         images=[('timber-house-front.jpg', 'Aggarwal Residence, Bhopal: the house under its timber roof, 3D concept'),
                 ('clients/shristi-3.jpg', 'Shristi Group Housing, Jaipur: aerial view of the layout')]),
    dict(slug='retail-clinics', no='04', name='Showrooms & clinics', short='Showrooms',
         line='Clear, welcoming spaces for customers and visitors.',
         intro='Showrooms and clinics planned around the customer: how people arrive, browse and pause, with lighting that sells the product and finishes that last.',
         consider=['Customer journeys and display', 'Lighting focused on the product', 'Glass and mirror to open up the space', 'Durable, easy-care finishes'],
         images=[('clients/liberty-2.jpg', 'Liberty Shoe Showroom, Agra: curved display shelving in use'),
                 ('clients/gp-saree-1.jpg', 'G.P. Saree Showroom, Chandni Chowk: the showroom in use')]),
    dict(slug='institutional', no='05', name='Institutional', short='Institutional',
         line='Durable, legible environments for learning and public use.',
         intro='Schools, colleges and technical institutes: buildings that are easy to find your way around, hard-wearing and pleasant to spend a working day in.',
         consider=['Campus and building planning', 'Wayfinding and circulation', 'Hard-wearing material strategy', 'Phased delivery on live sites'],
         images=[('clients/gnps-2.jpg', 'Greater Noida Public School: entrance hall with a timber coffered ceiling, 3D concept'),
                 ('clients/vivekananda-2.jpg', 'Vivekananda College, Sohna: the campus front, 3D concept')]),
    dict(slug='commercial', no='06', name='Commercial', short='Commercial',
         line='Workable buildings and interiors for changing businesses.',
         intro='Towers, business parks, a cineplex, showrooms and restaurant interiors: commercial buildings that work for owners, tenants and visitors alike.',
         consider=['Commercial planning and frontage', 'Building design and elevations', 'Tenant and visitor circulation', 'Delivery coordination'],
         images=[('clients/business-park-1.jpg', 'Business Park, NH-2 Faridabad: aerial view, 3D concept'),
                 ('expo-showroom-display-2.jpg', 'Showroom at India Expo Mart, Greater Noida: backlit shelving and walnut-finish panels')]),
    dict(slug='hospitality', no='07', name='Hotels & resorts', short='Hotels',
         line='Memorable guest experiences grounded in practical operations.',
         intro='Hotels and resorts where every room can have its own character, without losing sight of how housekeeping, service and maintenance run day to day.',
         consider=['Guest experience and arrival', 'Room and suite planning', 'Interior identity for each room type', 'Joinery that hides the technology'],
         images=[('clients/meradan-1.jpg', 'Meradan Grand, Varanasi: a suite, 3D concept'),
                 ('clients/lav-laxmi-2.jpg', 'Lav Laxmi Resorts, Haridwar: pools and landscape, 3D concept')]),
    dict(slug='workplaces', no='08', name='Offices & call centres', short='Offices',
         line='Focused, flexible settings for teams and organisations.',
         intro='Company offices and call centres planned around the work: clear zones, lighting where it is needed and modular systems that can change with the team.',
         consider=['Office planning and zoning', 'Selective, task-focused lighting', 'Modular workstations and storage', 'A colour accent to lift the mood'],
         images=[('clients/delhi-call-centre-2.jpg', 'Delhi Call Centre, Pusa Road: the operations floor, 3D concept'),
                 ('office-workstations-2.jpg', 'Engineering company office, Faridabad: workstation bays under a grid ceiling')]),
    dict(slug='culture-expo', no='09', name='Religious, cultural & expo', short='Culture & expo',
         line='Spaces that give people a reason to gather and explore.',
         intro='Temples, ashrams, a mandir and exhibition stands: places built for gatherings, ceremony and display, where proportion and craft matter.',
         consider=['Visitor flow and gathering spaces', 'Proportion and traditional detail', 'Exhibition stands built to travel', 'Craft and material expression'],
         images=[('ashram-elevation-concept.jpg', 'Shri Siddh Gaufa, Sawai Dham Ashram, Agra: the sandstone gateway, 3D concept'),
                 ('temple-elephant.jpg', 'Shri Lal Bawa Ji Maharaj Temple, Vrindavan: the carved elephant at the steps')]),
]


_LAL_BAWA = [n for n, _w, _h in json.loads((HERE / 'src' / 'clients.json').read_text()).get('lal-bawa-ji', [])]
_LB_CAP = {'lal-bawa-ji-1': 'Roof plan · 3D concept', 'lal-bawa-ji-2': 'The temple and its three shikharas · 3D concept',
           'lal-bawa-ji-3': 'The carved frontage · 3D concept', 'lal-bawa-ji-4': 'From the approach road · 3D concept'}
LAL_BAWA_CONCEPTS = [(f'clients/{n}.jpg', _LB_CAP.get(n, '3D concept')) for n in _LAL_BAWA]

PROJECTS = [
    # Residential interiors
    dict(sector='residential-interiors', name='Kukreja Residence', client='Mr. M.K. Kukreja', place='Sector 19, Faridabad', status='Completed 2023',
         brief='Uncluttered spaces, classical forms and warm colours: three bedrooms, a living-cum-dining area, a large drawing room, an entrance lobby and a kitchen.',
         concept='An impressive teak entrance door leads into a lobby with classical touches in its white-lit false ceiling. Classical forms and designer furniture make a sophisticated home.',
         usp=['Furniture with classical touches under an elliptical false ceiling with a central dome', 'Walls articulated with niches that hold glass paintings']),
    dict(sector='residential-interiors', name='Loyalka Residence', client='Mr. S.K. Loyalka', place='Rajpura Road, Delhi', status='Completed 2019',
         brief='Two identical units on the ground and first floors. Each has a drawing room, a spacious family lounge, a big airy kitchen and three bedrooms with attached dress and toilet, plus a terrace swimming pool.',
         concept='A timeless yet contemporary home for the client and his young family. Uniformity and proportion run through every room, balanced with originality, function and aesthetics, in an eco-friendly environment.'),
    dict(sector='residential-interiors', name='Gupta Residence', client='Mr. Vinod Gupta', place='Charmwood Village, Eros Garden', status='Design only (2019)'),
    dict(sector='residential-interiors', name='Kishore Residence', client='Mr. Jagat Kishore', place='Varanasi', status='Under construction, started 2024'),
    dict(sector='residential-interiors', name='Jain Residence', client='Mr. Neeraj Jain', place='Najafgarh, Delhi', status='Under construction',
         note='The finished rooms, front and garden, followed by the studio\'s 3D concepts for the drawing room, the partition between the drawing and living rooms, the media wall and the dining area.',
         photos=[('clients/jain-2.jpg', 'Dining room with a long marble table'),
                 ('clients/jain-8.jpg', 'Living room through folding timber doors'),
                 ('clients/jain-4.jpg', 'The front of the house'),
                 ('clients/jain-5.jpg', 'The garden and stone path'),
                 ('clients/jain-6.jpg', 'Entrance under a glass canopy'),
                 ('aj-living-built.jpg', 'The family lounge'),
                 ('aj-living-sliding-door.jpg', 'Sliding door from the lobby, mocha brown finish · 3D concept'),
                 ('aj-living-partition.jpg', 'Drawing and living room partition · 3D concept'),
                 ('aj-drawing-room-1.jpg', 'Drawing room · 3D concept'),
                 ('aj-drawing-room-2.jpg', 'Drawing room wall decor and furniture · 3D concept'),
                 ('aj-dining-concept.jpg', 'Dining table in Italian marble · 3D concept')]),
    dict(sector='residential-interiors', name='Yadav Residence', client='', place='Gurgaon', status='Completed',
         note='A walk-in wardrobe made by the studio, with bronze glass doors in slim frames and lit shelving behind.',
         photos=[('wardrobe-glass-built.jpg', 'The wardrobe with bronze glass doors')]),
    dict(sector='residential-interiors', name='Sachdeva Residence', client='Mr. Deepak Sachdeva', place='Greater Kailash I, New Delhi', status='Completed 2024',
         note='Interiors for a classical home: the stair hall under its dome, the spiral stair, the arched upper hall and the garden room, with the studio\'s 3D proposal for a new street elevation.',
         photos=[('classical-lobby-stair.jpg', 'The stair hall'),
                 ('classical-spiral-stair.jpg', 'The spiral stair'),
                 ('classical-stair-dome.jpg', 'Looking up the stairwell to the dome'),
                 ('classical-arched-hall.jpg', 'Arched openings off the upper hall'),
                 ('classical-conservatory.jpg', 'The arched garden room'),
                 ('classical-facade.jpg', 'The street front'),
                 ('classical-elevation-concept.jpg', 'A new street elevation · 3D concept')]),
    # Residential architecture
    dict(sector='residential-architecture', name='Private Residence', client='Private client', place='Faridabad, Haryana', status='Completed 2024',
         brief='A family home on three levels with a lift, a double-height lobby, a home theatre, a jacuzzi bath, a puja room and gardens on two levels.',
         concept='White Statuario marble frames, Gold Teak HPL bands and full-height glass, drawn in full by the studio from the street elevation to the furniture in every room.',
         link=('work/private-residence.html', 'Read the case study')),
    dict(sector='residential-architecture', name='Pranav Farmhouse', client='', place='Gurgaon', status='Under construction'),
    dict(sector='residential-architecture', name='Residence in Pitampura', client='Mr. Anshul Jain', place='Pitampura, New Delhi', status='Completed 2023',
         note='A four-storey street elevation in dark stone, timber and glass, the front boundary concept, the cantilevered balconies on site and the roof terrace under a timber pergola.',
         photos=[('pitampura-elevation.jpg', 'Street elevation, night view · 3D concept'),
                 ('as-residence-elevation.jpg', 'Front boundary and gate · 3D concept'),
                 ('pitampura-facade-built.jpg', 'Balconies and timber soffits'),
                 ('terrace-pergola-1.jpg', 'Roof terrace with a timber pergola and stone cladding'),
                 ('terrace-pergola-2.jpg', 'Pergola on steel columns over the terrace deck')]),
    dict(sector='residential-architecture', name='Chauhan Residence', client='Mr. Anil Chauhan', place='Sector 52, Noida', status='Completed 2025',
         note='Working floor plans for two levels, drawn at 1:100 with every room size and floor level: a foyer and mandir court with water bodies, a sunken garden, a pool along the rear, and above, the bedrooms around a cut-out over the dining hall.',
         photos=[('working-plan-ground.jpg', 'Ground floor working plan · drawing'),
                 ('working-plan-upper.jpg', 'First floor working plan · drawing')]),
    dict(sector='residential-architecture', name='Kukreja Residence', client='Mr. Rajesh Kukreja', place='Sector 14, Faridabad', status='',
         note='Working plans for a family home, drawn at 1:100 with every dimension: on the ground floor a lobby and stair, a drawing room, the kitchen, a bedroom suite and a long dining and living hall opening to the rear lawn and deck; above, two bedroom suites with walk-in closets, a lounge over the stair, a puja room and a covered terrace.',
         photos=[('kukreja-plan-ground.jpg', 'Ground floor working plan · drawing'),
                 ('kukreja-plan-first.jpg', 'First floor working plan · drawing')]),
    dict(sector='residential-architecture', name='Bansal Residence', client='Mr. Sandeep Bansal', place='Sector 15, Faridabad', status='Design only',
         note='A compact home on a 30 ft plot: parking and the stair on the stilt floor, then three bedrooms, a dining-cum-drawing room and a kitchen with a puja niche on the upper ground floor.',
         photos=[('bansal-plans.jpg', 'Site plan, stilt floor and upper ground floor · drawing')]),
    dict(sector='residential-architecture', name='Verma Residence', client='Mr. Verma', place='Sector 15A, Gurgaon', status='Completed 2025',
         note='A street elevation in stone and timber with a lit blue strip, shown at dusk and from the front.',
         photos=[('clients/bhopal-1.jpg', 'Street elevation in stone and timber, at dusk · 3D concept'),
                 ('aggarwal-elevation-option.jpg', 'Front elevation · 3D concept')]),
    dict(sector='residential-architecture', name='BG Housing', client='', place='Sohna, Gurgaon', status='Completed 2026'),
    dict(sector='residential-architecture', name='Solanki Residence', client='Mr. Dhirender Solanki', place='Bulandshahr, Uttar Pradesh', status='Completed 2021'),
    dict(sector='residential-architecture', name='Batra Residence', client='Mr. R.K. Batra', place='Sector 37, Faridabad', status='Completed 2019'),
    # Housing & residential
    dict(sector='housing', name='Shristi Group Housing', client='', place='Jaipur', status='Completed 2016'),
    dict(sector='housing', name='Giri Residence', client='Mr. Mithlesh Giri', place='Sector 1, IMT Manesar, Gurgaon', status='Completed 2009'),
    dict(sector='housing', name='Residence in Coventry', client='Mr. Rakesh (Bobby)', place='Poppy Field Court, Coventry, UK', status='Design only'),
    dict(sector='housing', name='Aggarwal Residence', client='Mr. Anil Aggarwal', place='Bhopal', status='Under construction',
         note='A wide, low house under a timber roof that runs out over the car porch, with a 20 ft wood-and-glass door into a double-height living and dining hall. The set closes with the ground floor plan.',
         photos=[('timber-house-front.jpg', 'Front elevation under the timber roof · 3D concept'),
                 ('timber-house-corner.jpg', 'Corner view with the lit stone screen · 3D concept'),
                 ('timber-house-porch.jpg', 'The car porch beneath the roof overhang · 3D concept'),
                 ('timber-house-aerial.jpg', 'From above: porch, drive and front lawn · 3D concept'),
                 ('interior-living-double.jpg', 'Double-height living room with the tall timber doors · 3D concept'),
                 ('interior-living-cream.jpg', 'Living room in cream and walnut · 3D concept'),
                 ('interior-living-brass-1.jpg', 'Drawing room with brass wall panels · 3D concept'),
                 ('interior-living-brass-2.jpg', 'Drawing room, the textured wall · 3D concept'),
                 ('interior-bedroom-arch-1.jpg', 'Bedroom with an arched wallpaper panel · 3D concept'),
                 ('interior-bedroom-arch-2.jpg', 'The same bedroom towards the wardrobe · 3D concept'),
                 ('interior-lounge-media.jpg', 'Lounge and media wall · 3D concept'),
                 ('aggarwal-ground-floor-plan.jpg', 'Ground floor plan · drawing')]),
    # Showrooms & clinics
    dict(sector='retail-clinics', name='G.P. Saree Showroom', client='', place='Chandni Chowk, Delhi', status='Completed 2013',
         brief='A two-storey showroom of 3,000 sq ft on the ground and second floors.',
         concept='A showroom of pure lines, where lighting was everything: it had to show off the saree collection. Low-height furniture pairs form with superior finishes, tempting today and timeless tomorrow.',
         usp=['Unique, eye-catching colour schemes', 'A false ceiling that adds depth to the interior', 'Glass and mirror to make the space feel larger']),
    dict(sector='retail-clinics', name='Wood Packer Showroom', client='', place='Delhi', status='Completed 2018',
         brief='A showroom for formal and casual garments, with simple, straight display racks in vibrant colours and lighting that highlights the collection.',
         concept='From the entrance, a glass door gives a view of the whole showroom, and the full height of the room is used for display.'),
    dict(sector='retail-clinics', name="Dr Gangwani's Clinic", client='', place='Paschim Vihar, Delhi', status='Completed 2010'),
    dict(sector='retail-clinics', name='Liberty Shoe Showroom', client='', place='Agra', status='Completed 2013'),
    # Institutional
    dict(sector='institutional', name='Greater Noida Public School', client='', place='Sector 37, Greater Noida', status='Completed 2008'),
    dict(sector='institutional', name='Vivekananda College', client='', place='Sohna, Gurgaon', status='Completed 2016'),
    dict(sector='institutional', name='Vishvkarma Technical & Management Institute', client='', place='Kot, Faridabad', status='Design only'),
    # Commercial
    dict(sector='commercial', name='Varun Towers', client='', place='NH-2, Delhi NCR', status='Completed 2013'),
    dict(sector='commercial', name='Moon Cineplex', client='', place='Khurja, Uttar Pradesh', status='Completed 2011'),
    dict(sector='commercial', name='Business Park', client='', place='NH-2, Faridabad', status='Completed 2016'),
    dict(sector='commercial', name='Amazone Regalia', client='', place='', status='Completed'),
    dict(sector='commercial', name='Restaurant interior', client='', place='', status='Under construction'),
    dict(sector='commercial', name='Showroom at Expo Mart', client='Mr. Jain', place='India Expo Mart, Greater Noida', status='Completed 2025',
         note='A shop fitted out inside a commercial arcade: glazed shopfronts, walnut-finish panels that open out into display shelving, backlit niches and a manager\'s cabin, shown before and after.',
         photos=[('expo-showroom-front.jpg', 'The finished showroom from the arcade'),
                 ('expo-showroom-display-2.jpg', 'Backlit shelving under a crystal pendant'),
                 ('expo-showroom-display-3.jpg', 'Display table and walnut-finish panels'),
                 ('expo-showroom-display-1.jpg', 'A panel opened out as display shelving'),
                 ('expo-cabin-interior.jpg', 'Cabin and fitted wall units'),
                 ('expo-showroom-entry.jpg', 'Through the entrance door'),
                 ('expo-facade-signage.jpg', 'Shopfront signage along the arcade'),
                 ('expo-corridor-1.jpg', 'The glazed shopfronts before fit-out'),
                 ('expo-corridor-2.jpg', 'Arcade frontage before fit-out'),
                 ('expo-corridor-vertical.jpg', 'Looking down the arcade'),
                 ('expo-mart-plan.jpg', 'Plan of the two showrooms off the gallery · drawing')]),
    # Hotels & resorts
    dict(sector='hospitality', name='Meradan Grand', client='', place='Varanasi · 128 rooms', status='Completed',
         brief='A 128-room hotel of rooms and suites, with every luxurious bedroom designed in its own style and theme.',
         concept='Curved, sand-blasted tempered-glass doors separate the executive suites from reception. A Jacobean four-poster bed dressed in Egyptian linen sits beside cabinetry that hides the minibar, espresso machine, TV and hi-fi.'),
    dict(sector='hospitality', name='Four Season Hotel', client='', place='Faiz Road, Karol Bagh, Delhi', status='Completed'),
    dict(sector='hospitality', name='Lav Laxmi Resorts', client='', place='Haridwar · 2 acres, 28 rooms', status='Completed'),
    # Offices & call centres
    dict(sector='workplaces', name='Engineering company office', client='', place='Faridabad', status='Completed 2018',
         brief='A two-storey office of 4,000 sq ft on the ground and first floors.',
         concept='Straight-line forms and wood tones, with a dash of turquoise to spread positivity. Lighting is focused on the work zones, and dramatically lit niches break up the plain walls.',
         note='The building has a tiled facade, arched windows and a blue composite-panel bay, followed inside by cabins, partitions and workstation bays, photographed from construction to fit-out.',
         photos=[('commercial-building-facade.jpg', 'The facade'),
                 ('commercial-acp-detail.jpg', 'Composite-panel arch detail'),
                 ('commercial-site-scaffolding.jpg', 'The building in scaffolding'),
                 ('office-arched-windows-site.jpg', 'Arched windows in the open office, before fit-out'),
                 ('office-partitions-site.jpg', 'Cabin partitions going in'),
                 ('office-workstations-1.jpg', 'Workstation bay with acoustic partitions'),
                 ('office-workstations-2.jpg', 'Open-plan workstations under a grid ceiling'),
                 ('office-cabin.jpg', 'A finished cabin with a timber-framed window')]),
    dict(sector='workplaces', name='WHAI EXIM Pvt Ltd', client='', place='Sector 5, IMT Manesar, Gurgaon', status='Completed'),
    dict(sector='workplaces', name='Delhi Call Centre', client='', place='Pusa Road, New Delhi', status='Completed 2019'),
    dict(sector='workplaces', name='Cotton Leather Udyog', client='', place='Najafgarh, Delhi', status='Under construction',
         note='Two options for a shop front, drawn with heights and materials: vertical blue fins over a timber-framed shopfront, or framed glazing with timber cladding. The last photograph shows the front during construction.',
         photos=[('cotton-leather-elevation-1.jpg', 'Front elevation, option one · drawing'),
                 ('cotton-leather-elevation-2.jpg', 'Front elevation, option two · drawing'),
                 ('cotton-leather-site.jpg', 'The front during construction')]),
    # Religious, cultural & expo
    dict(sector='culture-expo', name='Ultimate mats exhibition stall', client='', place='Bangalore', status='Completed'),
    dict(sector='culture-expo', name='Shri Lal Bawa Ji Maharaj Temple', client='', place='Vrindavan', status='Completed',
         note='A completed temple in carved pink sandstone and white marble: sculpted niches and pillars, an elephant at the steps, a domed chhatri with jali screens, and a prayer hall with an inlaid marble medallion leading to the sanctum.',
         photos=[('temple-prayer-hall.jpg', 'The prayer hall and the sanctum'),
                 ('temple-chhatri-dome.jpg', 'Domed chhatri over carved jali screens'),
                 ('temple-elephant.jpg', 'Carved sandstone elephant beside the steps'),
                 ('temple-deity-niche.jpg', 'A deity in a carved wall niche'),
                 ('temple-carved-pillar.jpg', 'Scrollwork carved into a sandstone pillar'),
                 ('temple-column-base.jpg', 'Fluted column on a carved base'),
                 ('temple-entrance.jpg', 'The entrance, with carved door surrounds'),
                 ('temple-forecourt-gate.jpg', 'Forecourt paving and the entrance gate'),
                 ('temple-jali-screen.jpg', 'Jali screen along the side walk'),
                 ('temple-marble-pillar.jpg', 'Carved white marble pillar in the hall'),
                 ('temple-sanctum.jpg', 'The sanctum under carved marble arches'),
                 ('temple-hall-view.jpg', 'The hall towards the side doors'),
                 ('temple-hall-jali.jpg', 'Marble jali window in the hall')] + LAL_BAWA_CONCEPTS),
    dict(sector='culture-expo', name='Shri Siddh Gaufa, Sawai Dham Ashram', client='', place='Agra', status='Under construction',
         note='A new gateway for the ashram campus: the studio\'s 3D side elevation of the carved sandstone frontage, with photographs of the existing gatehouse, courtyard, temple and entrance portal.',
         photos=[('ashram-elevation-concept.jpg', 'Side elevation of the proposed gateway · 3D concept'),
                 ('ashram-gatehouse.jpg', 'The existing gatehouse'),
                 ('ashram-gatehouse-side.jpg', 'The gatehouse from the side'),
                 ('ashram-courtyard-1.jpg', 'Buildings along the courtyard'),
                 ('ashram-temple-dome.jpg', 'The temple across the courtyard'),
                 ('ashram-portal-built.jpg', 'Carved entrance portal')]),
]

PHOTO_SLUG = {
    'Kukreja Residence': 'kukreja', 'Loyalka Residence': 'loyalka', 'Gupta Residence': 'gupta', 'Kishore Residence': 'kishore',
    'Pranav Farmhouse': 'pranav-farmhouse',
    'Shristi Group Housing': 'shristi', 'BG Housing': 'bg-housing', 'Solanki Residence': 'solanki', 'Giri Residence': 'giri',
    'Batra Residence': 'batra', 'Residence in Coventry': 'coventry', 
    'G.P. Saree Showroom': 'gp-saree', 'Wood Packer Showroom': 'wood-packer', "Dr Gangwani's Clinic": 'gangwani',
    'Liberty Shoe Showroom': 'liberty', 'Greater Noida Public School': 'gnps', 'Vivekananda College': 'vivekananda',
    'Vishvkarma Technical & Management Institute': 'vishvkarma', 'Varun Towers': 'varun-towers', 'Moon Cineplex': 'moon-cineplex',
    'Business Park': 'business-park', 'Amazone Regalia': 'amazone-regalia', 'Restaurant interior': 'restaurant',
    'Meradan Grand': 'meradan', 'Four Season Hotel': 'four-season', 'Lav Laxmi Resorts': 'lav-laxmi',
    'WHAI EXIM Pvt Ltd': 'whai-exim', 'Delhi Call Centre': 'delhi-call-centre',
    'Shri Lal Bawa Ji Maharaj Temple': 'lal-bawa-ji', 'Ultimate mats exhibition stall': 'ultimate-mats',
}
_CLIENT_PHOTOS = json.loads((HERE / 'src' / 'clients.json').read_text())
for _p in PROJECTS:
    if 'photos' in _p:
        continue   # photo-led projects list their own captioned photos
    _slug = PHOTO_SLUG.get(_p['name'])
    _p['photos'] = [f'clients/{n}.jpg' for n, _w, _h in _CLIENT_PHOTOS.get(_slug, [])] if _slug else []
    if _p['name'] == 'Private Residence':
        _p['photos'] = ['residence-corner.jpg', 'residence-front.jpg', 'residence-side.jpg', 'residence-elevation.jpg',
                        'drawing-room-jali.jpg', 'dining-classic.jpg', 'bedroom-warm.jpg']

# Cover photo for projects whose first photo from the old site is not the strongest
COVER = {'Shri Lal Bawa Ji Maharaj Temple': 'temple-elephant.jpg', 'Greater Noida Public School': 'clients/gnps-2.jpg',
         'Vivekananda College': 'clients/vivekananda-2.jpg', 'Varun Towers': 'clients/varun-towers-2.jpg', 'Lav Laxmi Resorts': 'clients/lav-laxmi-2.jpg',
         'Delhi Call Centre': 'clients/delhi-call-centre-2.jpg', "Dr Gangwani's Clinic": 'clients/gangwani-2.jpg', 'BG Housing': 'clients/bg-housing-3.jpg',
         'Solanki Residence': 'clients/solanki-3.jpg', 'Liberty Shoe Showroom': 'clients/liberty-2.jpg', 'Giri Residence': 'clients/giri-3.jpg',
         'Shristi Group Housing': 'clients/shristi-3.jpg', 'Engineering company office': 'office-workstations-2.jpg'}
for _p in PROJECTS:
    _c = COVER.get(_p['name'])
    if _c:
        _ph = _p['photos']
        _i = next((i for i, x in enumerate(_ph) if (x[0] if isinstance(x, tuple) else x) == _c), None)
        if _i:
            _p['photos'] = [_ph[_i]] + _ph[:_i] + _ph[_i + 1:]

# Order of projects on the Work page and every sector page: the strongest pictures first, drawings next,
# projects still waiting for photographs last. Ties keep the order above.
SHOWCASE = ['Aggarwal Residence', 'Shri Lal Bawa Ji Maharaj Temple', 'Meradan Grand', 'Verma Residence', 'Showroom at Expo Mart',
            'Sachdeva Residence', 'Private Residence', 'Lav Laxmi Resorts', 'Greater Noida Public School', 'Residence in Pitampura',
            'Jain Residence', 'Moon Cineplex', 'Business Park', 'Shri Siddh Gaufa, Sawai Dham Ashram', 'Pranav Farmhouse',
            'Four Season Hotel', 'Loyalka Residence', 'Varun Towers', 'Liberty Shoe Showroom', 'Vivekananda College', 'BG Housing',
            'Yadav Residence', 'G.P. Saree Showroom', 'Shristi Group Housing', 'Engineering company office',
            'Kukreja Residence|Sector 19, Faridabad', 'Gupta Residence', 'Delhi Call Centre', 'Restaurant interior', 'Amazone Regalia',
            'Kishore Residence', 'Solanki Residence', 'Batra Residence', 'WHAI EXIM Pvt Ltd', 'Wood Packer Showroom', "Dr Gangwani's Clinic",
            'Ultimate mats exhibition stall', 'Giri Residence', 'Residence in Coventry', 'Vishvkarma Technical & Management Institute',
            'Chauhan Residence', 'Kukreja Residence|Sector 14, Faridabad', 'Bansal Residence', 'Cotton Leather Udyog']
def _rank(p):
    for key in (f"{p['name']}|{p['place']}", p['name']):
        if key in SHOWCASE:
            return SHOWCASE.index(key)
    return len(SHOWCASE) + (0 if p['photos'] else 100)
PROJECTS.sort(key=_rank)

SECTOR_BY_SLUG = {s['slug']: s for s in SECTORS}
for s in SECTORS:
    s['projects'] = [p for p in PROJECTS if p['sector'] == s['slug']]

# Words that must never appear on the site. The list lives in src/banned.txt,
# which is kept out of the repository; without it this check is skipped.
_BANNED_FILE = HERE / 'src' / 'banned.txt'
BANNED = [w.strip().lower() for w in _BANNED_FILE.read_text().splitlines() if w.strip()] if _BANNED_FILE.exists() else []

# ---------------------------------------------------------------------------
# Small helpers
# ---------------------------------------------------------------------------
ARROW = '<svg class="arr" viewBox="0 0 18 10" aria-hidden="true"><path d="M0 5h16M12 1l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>'


def e(text: str) -> str:
    return escape(text, quote=True)


def image_size(path: Path):
    try:
        from PIL import Image
        with Image.open(path) as im:
            return im.size
    except Exception:
        return None


STATUS_LABEL = {'completed': 'Completed', 'construction': 'Under construction', 'design': 'Design only', 'other': 'Concepts & proposals'}


def status_key(text: str) -> str:
    t = (text or '').lower()
    if not t:
        return ''
    if 'under construction' in t:
        return 'construction'
    if 'concept' in t or 'proposal' in t or 'drawings' in t:
        return 'other'
    if t.startswith('completed') or 'built' in t:
        return 'completed'
    if 'design' in t:
        return 'design'
    return 'other'


def project_card(p: dict, show_sector: bool) -> str:
    """A client feature: the firm's notes on one side, a photo gallery on the other."""
    s = SECTOR_BY_SLUG[p['sector']]
    meta = []
    skey = status_key(p.get('status', ''))
    if p.get('client'):
        meta.append(f'<span class="m-client"><b>Client</b>{e(p["client"])}</span>')
    if p.get('place'):
        meta.append(f'<span class="m-place"><b>Location</b>{e(p["place"])}</span>')
    if show_sector:
        meta.append(f'<span class="m-sector"><b>Sector</b><a href="work/{s["slug"]}.html">{e(s["name"])}</a></span>')
    body = []
    if p.get('brief'):
        body.append(f'<div class="pn-block"><h4>Project brief</h4><p>{e(p["brief"])}</p></div>')
    if p.get('concept'):
        body.append(f'<div class="pn-block"><h4>Concept</h4><p>{e(p["concept"])}</p></div>')
    if p.get('note'):
        body.append(f'<div class="pn-block"><h4>In the photographs</h4><p>{e(p["note"])}</p></div>')
    if p.get('usp'):
        items = ''.join(f'<li>{e(u)}</li>' for u in p['usp'])
        body.append(f'<div class="pn-block"><h4>Highlights</h4><ul class="ticks">{items}</ul></div>')
    if p.get('link'):
        href, label = p['link']
        body.append(f'<a class="link-line" href="{href}">{e(label)} {ARROW}</a>')
    photos = [ph if isinstance(ph, tuple) else (ph, '') for ph in (p.get('photos') or [])]
    gallery = ''
    if photos:
        first, first_cap = photos[0]
        alt = f'{p["name"]}: {first_cap}' if first_cap else f'{p["name"]}, {s["name"].lower()} by D.S. Design Sense'
        thumbs = ''.join(
            f'<button type="button" class="pf-thumb{" on" if k == 0 else ""}" data-full="assets/{ph}"'
            f'{f" data-cap={chr(34)}{e(cap)}{chr(34)}" if cap else ""} aria-pressed="{"true" if k == 0 else "false"}" aria-label="Show photo {k + 1} of {len(photos)}{": " + e(cap) if cap else ""}">'
            f'<img src="assets/{ph}" alt=""></button>' for k, (ph, cap) in enumerate(photos))
        gallery = (f'<div class="pf-gallery" data-cgal data-title="{e(p["name"])}">'
                   f'<button type="button" class="pf-main" aria-label="Enlarge photos of {e(p["name"])}">'
                   f'<img src="assets/{first}" alt="{e(alt)}"><span class="pf-count">01 / {len(photos):02d}</span>'
                   f'<span class="pf-cap">{e(first_cap)}</span></button>'
                   f'<div class="pf-thumbs">{thumbs}</div></div>')
    cls = 'pfeature' + ('' if photos else ' no-photos')
    if not photos:
        initials = ''.join(w[0] for w in re.findall(r"[A-Za-z][A-Za-z.']*", p['name'])[:2]).upper()
        gallery = (f'<div class="pf-ph" aria-hidden="true"><span class="mono">{s["no"]} · {e(s["short"])}</span>'
                   f'<strong>{e(initials)}</strong><small>Photographs to follow</small></div>')
    count = len(photos)
    return (f'<article class="{cls}" data-sector="{s["slug"]}" data-status="{skey}" data-photos="{count}">'
            f'<button type="button" class="pf-open" aria-label="Open {e(p["name"])}"></button>'
            f'<div class="pf-text"><header><span class="pn-no mono">{s["no"]} · {e(s["short"])}</span><h3>{e(p["name"])}</h3>'
            f'<div class="pn-meta">{"".join(meta)}</div></header>{"".join(body)}</div>{gallery}</article>')


def block_projects(arg: str) -> str:
    if arg == 'all':
        chips = ['<button class="chip" type="button" data-pfilter="all" aria-pressed="true">All<span class="count">%d</span></button>' % len(PROJECTS)]
        for s in SECTORS:
            chips.append(f'<button class="chip" type="button" data-pfilter="{s["slug"]}" aria-pressed="false">{e(s["short"])}<span class="count">{len(s["projects"])}</span></button>')
        mode = ('<div class="pmode" role="group" aria-label="Layout"><button type="button" data-pmode="grid" aria-pressed="true">'
                '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 1.5h5v5h-5zM9.5 1.5h5v5h-5zM1.5 9.5h5v5h-5zM9.5 9.5h5v5h-5z" fill="none" stroke="currentColor"/></svg>Grid</button>'
                '<button type="button" data-pmode="list" aria-pressed="false"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 2.5h13M1.5 8h13M1.5 13.5h13" fill="none" stroke="currentColor"/></svg>In full</button></div>')
        cards = ''.join(project_card(p, True) for p in PROJECTS)
        return (f'<div class="pfilters" role="group" aria-label="Filter projects by sector"><span class="pf-label mono">Sector</span>{"".join(chips)}</div>'
                f'<div class="pf-bar"><p class="pf-shown mono" aria-live="polite"><b>{len(PROJECTS)}</b> projects shown</p>{mode}</div>'
                f'<div class="pfeatures" data-pnotes data-mode="grid">{cards}</div>')
    s = SECTOR_BY_SLUG[arg]
    return f'<div class="pfeatures" data-mode="grid">{"".join(project_card(p, False) for p in s["projects"])}</div>'


def block_sectors(_arg: str) -> str:
    out = []
    for s in SECTORS:
        n = len(s['projects'])
        img = s['images'][0][0] if s['images'] else ''
        visual = f'<img src="assets/{img}" alt="">' if img else '<span class="sc-sketch" aria-hidden="true"></span>'
        names = ' · '.join(e(p['name']) for p in s['projects'][:3])
        out.append(f'<a class="sector-card" href="work/{s["slug"]}.html"><div class="sc-img">{visual}</div>'
                   f'<div class="sc-body"><span class="mono">{s["no"]} / {n} project{"s" if n != 1 else ""}</span>'
                   f'<h3>{e(s["name"])}</h3><p>{e(s["line"])}</p><small>{names}</small></div></a>')
    return f'<div class="sector-grid">{"".join(out)}</div>'


def block_clients(_arg: str) -> str:
    items = []
    for p in PROJECTS:
        label = p['name']
        items.append(f'<span>{e(label)}</span><i aria-hidden="true"></i>')
    return (f'<div class="marquee clients-marquee" aria-label="Some of the studio\'s clients and projects">'
            f'<div class="marquee-track"><div class="marquee-group">{"".join(items)}</div></div></div>')


INTRO_INDEX = [('Homes', ['residential-architecture', 'housing']), ('Temples & ashrams', ['culture-expo']),
               ('Hotels & resorts', ['hospitality']), ('Schools & colleges', ['institutional']),
               ('Workplaces', ['workplaces', 'commercial'])]


def block_introindex(_arg: str) -> str:
    """Home: the sectors named in the opening statement, each with its project count."""
    rows = []
    for label, slugs in INTRO_INDEX:
        n = sum(len(SECTOR_BY_SLUG[sl]['projects']) for sl in slugs)
        rows.append(f'<li><a href="work/{slugs[0]}.html"><span class="ii-name">{e(label)}</span>'
                    f'<span class="ii-n">{n:02d}</span>{ARROW}</a></li>')
    return (f'<nav class="intro-index" aria-label="Sectors"><ol>{"".join(rows)}</ol>'
            f'<a class="link-line" href="portfolio.html#sectors">All nine sectors {ARROW}</a></nav>')


BLOCKS = {'projects': block_projects, 'sectors': block_sectors, 'clients': block_clients, 'introindex': block_introindex, 'cta': lambda _a: CTA_DEFAULT,
          'projectcount': lambda _a: str(len(PROJECTS))}


def expand_blocks(html: str) -> str:
    def sub(m):
        name, _, arg = m.group(1).strip().partition(' ')
        return BLOCKS[name](arg.strip())
    return re.sub(r'\{\{\s*([a-z]+(?: [a-z0-9-]+)?)\s*\}\}', sub, html)


# ---------------------------------------------------------------------------
# Sector pages (generated)
# ---------------------------------------------------------------------------
def sector_page(i: int, s: dict) -> tuple[dict, str]:
    prev_s, next_s = SECTORS[i - 1], SECTORS[(i + 1) % len(SECTORS)]
    consider = ''.join(f'<li>{e(c)}</li>' for c in s['consider'])
    n = len(s['projects'])
    gallery = ''
    if s['images']:
        figs = ''.join(f'<figure class="sp-fig" data-reveal><div class="img-frame"><img src="assets/{img}" alt="{e(alt)}"></div><figcaption class="caption">{e(alt)}</figcaption></figure>' for img, alt in s['images'])
        gallery = f'<section class="section tight"><div class="wrap"><div class="sp-gallery n{len(s["images"])}">{figs}</div></div></section>'
    body = f'''
<section class="page-lead sector-lead">
  <div class="wrap">
    <p class="crumbs"><a href="index.html">Home</a> / <a href="portfolio.html#sectors">Work</a> / Sector {s["no"]}</p>
    <div class="sl-grid">
      <div>
        <span class="label">Sector {s["no"]} · {n} project{"s" if n != 1 else ""}</span>
        <h1 class="display" data-split>{e(s["name"])}.</h1>
        <p class="lead">{e(s["line"])}</p>
      </div>
      <span class="sl-no" aria-hidden="true">{s["no"]}</span>
    </div>
  </div>
</section>
<section class="section sheet">
  <div class="wrap two-col align-start">
    <div>
      <span class="label">What we consider</span>
      <h2 class="h2" data-split>The brief shapes<br>the <em>response</em>.</h2>
    </div>
    <div>
      <p class="lead">{e(s["intro"])}</p>
      <ul class="ticks">{consider}</ul>
      <a class="btn" href="contact.html" data-magnetic>Ask about this sector {ARROW}</a>
    </div>
  </div>
</section>
{gallery}
<section class="section">
  <div class="wrap">
    <div class="sec-head">
      <div><span class="label">Project notes</span><h2 class="h2" data-split>Work in this <em>sector</em>.</h2></div>
      
    </div>
    {{{{projects {s["slug"]}}}}}
  </div>
</section>
<nav class="section tight sheet sector-nav" aria-label="Other sectors">
  <div class="wrap sn-grid">
    <a href="work/{prev_s["slug"]}.html"><span class="mono">← Sector {prev_s["no"]}</span><strong>{e(prev_s["name"])}</strong></a>
    <a href="portfolio.html#sectors" class="sn-all"><span class="mono">All nine</span><strong>Sectors</strong></a>
    <a href="work/{next_s["slug"]}.html"><span class="mono">Sector {next_s["no"]} →</span><strong>{e(next_s["name"])}</strong></a>
  </div>
</nav>
{CTA_DEFAULT}
'''
    meta = dict(title=s['name'], description=f'{s["name"]} by D.S. Design Sense LLP: {s["line"]}', nav='portfolio', sheet=f'B-{s["no"]}')
    return meta, body


CTA_DEFAULT = '''
<section class="cta-big">
  <div class="wrap">
    <div>
      <span class="label">Begin</span>
      <h2 data-split>Bring the plot.<br>We'll bring the <em>pencil</em>.</h2>
      <p>A first meeting needs no finished brief: a site, a sense of how you live, and a conversation at our studio in Faridabad.</p>
      <div class="contacts"><a href="tel:+911294199722">+91 129 419 9722</a><a href="mailto:info@designsense.co.in">info@designsense.co.in</a></div>
    </div>
    <a class="orb" href="contact.html" data-magnetic="0.25" aria-label="Start your project on the contact page">
      <svg class="ring-text" viewBox="0 0 200 200" aria-hidden="true"><defs><path id="ringPath" d="M100,100 m-82,0 a82,82 0 1,1 164,0 a82,82 0 1,1 -164,0"/></defs><text font-family="Oswald, sans-serif" font-size="13" letter-spacing="5" fill="currentColor"><textPath href="#ringPath">START YOUR PROJECT · START YOUR PROJECT · </textPath></text></svg>
      Start
    </a>
  </div>
</section>
'''


# ---------------------------------------------------------------------------
# The closing call to action: an isometric model of a small house on its plot.
# It tilts with the pointer; on hover the floors lift apart and the lines redraw.
# ---------------------------------------------------------------------------
def _iso(x, y, z, s=9.6, ox=98.0, oy=91.0):
    import math
    c, k = math.cos(math.radians(30)), math.sin(math.radians(30))
    return (ox + (x - z) * c * s, oy - y * s + (x + z) * k * s)


def _pts(points):
    return ' '.join(f'{px:.1f},{py:.1f}' for px, py in (_iso(*p) for p in points))


def _volume(x0, x1, y0, y1, z0, z1, cls=''):
    top = [(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)]
    front = [(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
    right = [(x1, y0, z0), (x1, y0, z1), (x1, y1, z1), (x1, y1, z0)]
    return ''.join(f'<polygon class="ao-{n} {cls}" pathLength="1" points="{_pts(f)}"/>' for n, f in (('r', right), ('f', front), ('t', top)))


def arch_orb(href: str, label: str, aria: str, extra: str = '') -> str:
    # plot outline and dimension line on the ground plane
    plot = _pts([(-1, 0, -1), (11, 0, -1), (11, 0, 8), (-1, 0, 8)])
    dim_a, dim_b = _iso(-1, 0, 9.4), _iso(11, 0, 9.4)
    base = _volume(0.5, 7.5, 0, 0.5, 0.5, 7, 'ao-plinth')
    l0 = _volume(1, 7, 0.5, 3.4, 1, 6.4)
    door = f'<polygon class="ao-door" points="{_pts([(4, .5, 6.4), (5.1, .5, 6.4), (5.1, 2.7, 6.4), (4, 2.7, 6.4)])}"/>'
    glaz0 = f'<polygon class="ao-glass" points="{_pts([(1.4, .9, 6.4), (3.6, .9, 6.4), (3.6, 3.0, 6.4), (1.4, 3.0, 6.4)])}"/>'
    l1 = _volume(2.6, 9.4, 3.4, 6.3, 0.4, 5.9)
    strip = f'<polygon class="ao-glass" points="{_pts([(3.2, 4.2, 5.9), (8.8, 4.2, 5.9), (8.8, 5.4, 5.9), (3.2, 5.4, 5.9)])}"/>'
    louv = ''.join(f'<line class="ao-line" x1="{_iso(9.4, 3.8, z)[0]:.1f}" y1="{_iso(9.4, 3.8, z)[1]:.1f}" x2="{_iso(9.4, 5.9, z)[0]:.1f}" y2="{_iso(9.4, 5.9, z)[1]:.1f}"/>' for z in (1.2, 2.0, 2.8, 3.6, 4.4, 5.2))
    roof = _volume(2.2, 9.8, 6.3, 6.75, 0, 6.3)
    perg = ''.join(f'<line class="ao-line" x1="{_iso(1, 3.9, z)[0]:.1f}" y1="{_iso(1, 3.9, z)[1]:.1f}" x2="{_iso(2.6, 3.9, z)[0]:.1f}" y2="{_iso(2.6, 3.9, z)[1]:.1f}"/>' for z in (1.4, 2.4, 3.4, 4.4, 5.4, 6.2))
    north = '<g class="ao-north" transform="translate(38 42)"><circle r="11"/><path d="M0 -8 L4 6 L0 3 L-4 6Z"/><text y="-14" text-anchor="middle">N</text></g>'
    svg = (f'<svg class="ao-svg" viewBox="0 0 220 220" aria-hidden="true">'
           f'<circle class="ao-site" cx="110" cy="110" r="104"/>'
           f'<g class="ao-model">'
           f'<polygon class="ao-plot" points="{plot}"/>'
           f'<line class="ao-dim" x1="{dim_a[0]:.1f}" y1="{dim_a[1]:.1f}" x2="{dim_b[0]:.1f}" y2="{dim_b[1]:.1f}"/>'
           f'<g class="ao-g ao-g0">{base}{l0}{glaz0}{door}{perg}</g>'
           f'<g class="ao-g ao-g1">{l1}{strip}{louv}</g>'
           f'<g class="ao-g ao-g2">{roof}</g></g>{north}</svg>')
    return (f'<a class="arch-orb{extra}" href="{href}" aria-label="{e(aria)}">{svg}'
            f'<span class="ao-label"><b>{e(label)}</b><i>{"Plan it floor by floor" if label == "Brief" else "Start your project"} →</i></span></a>')


def replace_orbs(html: str) -> str:
    def sub(m):
        tag = m.group(0)
        href = re.search(r'href="([^"]+)"', tag).group(1)
        aria = re.search(r'aria-label="([^"]+)"', tag)
        label = 'Brief' if 'brief' in href.lower() else 'Start'
        extra = ' arch-orb-light' if 'orb-light' in tag else ''
        return arch_orb(href, label, aria.group(1) if aria else 'Start your project on the contact page', extra)
    return re.sub(r'<a class="orb[" ].*?</a>', sub, html, flags=re.S)


# ---------------------------------------------------------------------------
# Shared chrome
# ---------------------------------------------------------------------------
def mast_drawing() -> str:
    svg = (OUT / 'assets' / 'mast-drawing.svg').read_text()
    # give every stroke its own re-sketch delay, spread over the loop
    def add_delay(m):
        i = int(m.group(1))
        return f'--i:{i};--d:{2 + ((i * 37) % 170) / 10:.1f}s'
    return re.sub(r'--i:(\d+)', add_delay, svg).strip()


def nav_links(current: str, cls: str = '') -> str:
    out = []
    for key, label, href in NAV:
        cur = ' aria-current="page"' if key == current else ''
        out.append(f'<li><a href="{href}" data-nav="{key}"{cur}>{label}</a></li>')
    return ''.join(out)


def head(meta: dict, has_x3d: bool) -> str:
    title = meta['title']
    full_title = SITE['name'] if title == 'Home' else f'{title} | {SITE["name"]}'
    desc = meta.get('description', '')
    x3d_css = '\n<link rel="stylesheet" href="css/x3d.css">' if has_x3d else ''
    return f'''<!doctype html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<script>try{{var d=document.documentElement;var p=localStorage.getItem("ds-theme")||"system";d.dataset.themePref=p;if(p==="dark"||(p==="system"&&matchMedia("(prefers-color-scheme: dark)").matches))d.dataset.theme="dark";if(sessionStorage.getItem("ds-wipe"))d.classList.add("wipe-in")}}catch(e){{}}</script>
{import_map()}
<title>{e(full_title)}</title>
<meta name="description" content="{e(desc)}">
<meta name="theme-color" content="#7a2e5c">
<meta name="ds-build" content="{build_stamp()}">
<meta property="og:title" content="{e(full_title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:type" content="website">
<meta property="og:image" content="assets/x3d-fallback.jpg">
<link rel="icon" href="assets/favicon.png" type="image/png">
<link rel="icon" href="assets/ds-logo.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="assets/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@400&family=Instrument+Serif:ital@0;1&family=Jost:wght@300;400;500;600&family=Oswald:wght@300;400;500&family=Open+Sans:wght@600;700&display=swap">
<link rel="stylesheet" href="css/site.css">{x3d_css}
</head>'''


def menu_items(current: str) -> str:
    out = []
    for i, (k, l, h) in enumerate(NAV):
        cur = ' aria-current="page"' if k == current else ''
        out.append(f'<li><a href="{h}"{cur}><span>0{i + 1}</span>{l}</a></li>')
    return ''.join(out)


def masthead(current: str) -> str:
    return f'''<header class="masthead">
  <div class="mast-top">
    {mast_drawing()}
    <a class="lockup" href="index.html" aria-label="{SITE["name"]}, home">
      <img class="lockup-logo" src="assets/ds-logo.svg" alt="" width="344" height="262" data-eager>
      <span class="lockup-text"><strong>{SITE["name"]}</strong><span class="tag">Architects <i>|</i> Interior Designers <i>|</i> Project Managers</span></span>
    </a>
    <div class="theme-toggle" role="group" aria-label="Theme"><span class="tt-thumb" aria-hidden="true"></span><button type="button" data-theme-set="light" aria-pressed="false" aria-label="Day" title="Day"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/></svg></button><button type="button" data-theme-set="system" aria-pressed="true" aria-label="Match my device" title="Match my device"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.5"/><path class="fill" d="M12 4.5a7.5 7.5 0 0 1 0 15Z"/></svg></button><button type="button" data-theme-set="dark" aria-pressed="false" aria-label="Night" title="Night"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5Z"/></svg></button></div>
    {parent_link("sister-mast")}
    <button class="menu-btn" type="button" data-menu-open aria-expanded="false" aria-controls="menu">Menu <i aria-hidden="true"></i></button>
  </div>
  <div class="mast-rule" aria-hidden="true"></div>
  <nav class="mast-nav" aria-label="Main"><ul>{nav_links(current)}</ul></nav>
</header>
<div class="minibar" aria-hidden="true">
  <div class="wrap">
    <a class="mini-brand" href="index.html" tabindex="-1"><img src="assets/ds-logo.svg" alt="" width="344" height="262" data-eager><span><strong>{SITE["name"]}</strong><span>{SITE["tagline"]}</span></span></a>
    <ul class="mini-nav">{nav_links(current)}</ul>
    <div class="theme-toggle" role="group" aria-label="Theme"><span class="tt-thumb" aria-hidden="true"></span><button type="button" tabindex="-1" data-theme-set="light" aria-pressed="false" aria-label="Day" title="Day"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/></svg></button><button type="button" tabindex="-1" data-theme-set="system" aria-pressed="true" aria-label="Match my device" title="Match my device"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.5"/><path class="fill" d="M12 4.5a7.5 7.5 0 0 1 0 15Z"/></svg></button><button type="button" tabindex="-1" data-theme-set="dark" aria-pressed="false" aria-label="Night" title="Night"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5Z"/></svg></button></div>
    <button class="menu-btn mini-menu" type="button" data-menu-open tabindex="-1">Menu <i aria-hidden="true"></i></button>
  </div>
</div>
<div class="menu" id="menu" aria-hidden="true" role="dialog" aria-label="Site menu">
  <div class="menu-head"><img src="assets/ds-logo-light.svg" alt="" width="344" height="262"><button class="menu-close" type="button" aria-label="Close menu"><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M1 1l16 16M17 1L1 17" stroke="currentColor" stroke-width="1.4"/></svg></button></div>
  <ol>{menu_items(current)}</ol>
  <div class="menu-foot">{parent_link("sister-menu")}<a href="{SITE["phone_href"]}">{SITE["phone"]}</a><a href="mailto:{SITE["email"]}">{SITE["email"]}</a><span>{SITE["address"][0]}, Faridabad</span></div>
</div>'''


def footer(meta: dict) -> str:
    links = ''.join(f'<li><a href="{h}">{l}</a></li>' for k, l, h in NAV if k != 'index')
    svc = ''.join(f'<li><a href="services.html#{a}">{l}</a></li>' for a, l in [
        ('architecture', 'Architecture'), ('interiors', 'Interiors'), ('kitchens', 'Kitchens'),
        ('joinery', 'Wardrobes & offices'), ('renovation', 'Renovation'), ('management', 'Project management')])
    return f'''<footer class="titleblock">
  <div class="wrap">
    <div class="tb-grid">
      <div class="tb-cell tb-brand">
        <img class="tb-logo" src="assets/ds-logo.svg" alt="D.S. Design Sense" width="344" height="262">
        <p>Architecture, total interior design and project management since 2001. Part of D.S. Doors India Limited.</p>
        {parent_link("sister-foot", "Doors, kitchens & furniture")}
      </div>
      <div class="tb-cell"><span class="tb-k">Studio</span><div class="tb-v">{"<br>".join(SITE["address"])}</div></div>
      <div class="tb-cell"><span class="tb-k">Contact</span><div class="tb-v"><a href="{SITE["phone_href"]}">{SITE["phone"]}</a><br><a href="mailto:{SITE["email"]}">{SITE["email"]}</a><br><span class="tb-small">Visits by appointment</span></div></div>
      <div class="tb-cell"><span class="tb-k">Navigate</span><ul class="tb-links">{links}</ul></div>
      <div class="tb-cell tb-wide"><span class="tb-k">Services</span><ul class="tb-links">{svc}</ul></div>
      <div class="tb-cell tb-sheet"><div><span class="tb-k">Sheet</span><strong>{e(meta.get("sheet", "A-00"))}</strong></div>
        <svg class="north" viewBox="0 0 46 46" aria-label="North arrow"><circle cx="23" cy="23" r="21" fill="none" stroke="currentColor"/><path d="M23 6l7 26-7-5-7 5z" fill="currentColor"/><text x="23" y="44" font-size="7" text-anchor="middle" font-family="DM Mono, monospace" fill="currentColor">N</text></svg>
      </div>
    </div>
    <div class="tb-foot"><span>© <span data-year>2026</span> {SITE["name"]}</span><span>Faridabad · Delhi NCR</span></div>
  </div>
</footer>'''


LOADER = '''<div class="loader" aria-hidden="true">
  <div class="loader-inner">
    <div class="loader-logo"><img src="assets/ds-logo.svg" alt="" width="344" height="262" data-eager></div>
    <div class="loader-bar"><i></i></div>
    <div class="loader-count">Drawing <b>000</b></div>
  </div>
</div>'''

CHROME_TOP = '''<a class="skip-link" href="#main">Skip to content</a>
<div class="wipe" aria-hidden="true"><div class="wipe-under"></div><div class="wipe-panel"><div class="wipe-sheet"><i class="wc wc-tl"></i><i class="wc wc-tr"></i><i class="wc wc-bl"></i><i class="wc wc-br"></i><span class="wm wm-tl">D.S. Design Sense LLP</span><span class="wm wm-tr">Sheet <b class="wipe-no">01</b> / 07</span><span class="wm wm-bl">Architects · Interior Designers · Project Managers</span><span class="wm wm-br">Faridabad · Since 2001</span></div><div class="wipe-mark"><span class="wipe-logo"><img class="wl-day" src="assets/ds-logo.svg" alt="" width="344" height="262"><img class="wl-night" src="assets/ds-logo-night.svg" alt="" width="344" height="262"></span><span class="wipe-label"><span></span></span><span class="wipe-line"><i></i></span></div></div></div>
<div class="cursor" aria-hidden="true"><div class="cursor-ring"><b><i></i><i></i><i></i><i></i></b></div><div class="cursor-dot"><i></i></div></div>'''


def import_map() -> str:
    """Three.js, plus every site module mapped to a content-hashed URL. Modules import
    each other by relative path, so this is what keeps a redeploy from mixing new and
    cached files."""
    imports = {'three': './vendor/three.module.js', 'three/addons/': './vendor/addons/'}
    for f in sorted([*(OUT / 'js' / '3d').glob('*.js'), OUT / 'js' / 'brief.js', OUT / 'js' / 'brief3d.js', OUT / 'js' / 'pdf.js']):
        if f.exists():
            rel = f.relative_to(OUT).as_posix()
            imports[f'./{rel}'] = f'./{rel}?v={hashlib.sha1(f.read_bytes()).hexdigest()[:8]}'
    return f'<script type="importmap">{json.dumps({"imports": imports}, separators=(",", ":"))}</script>'


def scripts(has_x3d: bool) -> str:
    out = ['<script src="vendor/gsap.min.js" defer></script>',
           '<script src="vendor/ScrollTrigger.min.js" defer></script>',
           '<script src="vendor/lenis.min.js" defer></script>',
           '<script src="js/site.js" defer></script>']
    if has_x3d:
        out.append('<script type="module" src="js/3d/app.js"></script>')
    return '\n'.join(out)


# ---------------------------------------------------------------------------
# Post-processing
# ---------------------------------------------------------------------------
URL_ATTRS = ('href', 'src', 'srcset', 'data-fallback', 'data-img', 'data-render', 'data-sketch', 'data-full', 'poster', 'action')


def add_image_attrs(html: str) -> str:
    def fix(m):
        tag = m.group(0)
        src_m = re.search(r'\ssrc="([^"]+)"', tag)
        if not src_m or src_m.group(1).startswith(('http', 'data:')):
            return tag
        src = src_m.group(1)
        path = OUT / src
        if 'width=' not in tag:
            size = image_size(path)
            if size:
                tag = tag.replace(' src=', f' width="{size[0]}" height="{size[1]}" src=', 1)
        if 'srcset=' not in tag and src.endswith('.jpg'):
            md = path.with_name(path.stem + '-md.jpg')
            size = image_size(path)
            if md.exists() and size:
                mdw = (image_size(md) or (900, 0))[0]
                mdsrc = src.rsplit('/', 1)[0] + '/' + md.name
                # browsers that support sizes="auto" (lazy images only) measure the real width; others use the fallback
                lazy = 'data-eager' not in tag and 'loading="eager"' not in tag
                sizes = '120px' if 'pf-thumb' in m.string[max(0, m.start() - 160):m.start()] else ('auto, ' if lazy else '') + '(max-width: 767px) 100vw, 60vw'
                tag = tag.replace(' src=', f' srcset="{mdsrc} {mdw}w, {src} {size[0]}w" sizes="{sizes}" src=', 1)
        if 'data-eager' in tag:
            tag = tag.replace(' data-eager', '')
            if 'decoding=' not in tag:
                tag = tag.replace('<img', '<img decoding="async"', 1)
        elif 'loading=' not in tag:
            tag = tag.replace('<img', '<img loading="lazy" decoding="async"', 1)
        return tag
    return re.sub(r'<img\b[^>]*>', fix, html)


_BUILD = None


def build_stamp() -> str:
    """A number that grows whenever the site's code or pages change (and only then), written into
    every page so a page the browser kept from before an update can tell it is out of date."""
    global _BUILD
    if _BUILD:
        return _BUILD
    h = hashlib.sha1()
    files = sorted([*HERE.glob('src/pages/**/*.html'), *OUT.glob('js/**/*.js'), *OUT.glob('css/*.css'), HERE / 'build.py', HERE / 'src/clients.json'])
    for f in files:
        if 'vendor' not in f.parts:
            h.update(f.read_bytes())
    digest = h.hexdigest()[:12]
    stamp_file = HERE / 'src' / 'build-stamp.json'
    try:
        saved = json.loads(stamp_file.read_text())
    except Exception:
        saved = {}
    if saved.get('hash') != digest:
        saved = {'hash': digest, 'stamp': str(int(time.time()))}
        stamp_file.write_text(json.dumps(saved) + '\n')
    _BUILD = saved['stamp']
    return _BUILD


def version_assets(html: str) -> str:
    """Append a content hash to local CSS and JS links, so a redeploy never pairs new
    HTML with a stylesheet or script the browser cached from the last one."""
    def fix(m):
        attr, path = m.group(1), m.group(2)
        f = OUT / path
        if not f.exists():
            return m.group(0)
        digest = hashlib.sha1(f.read_bytes()).hexdigest()[:8]
        return f'{attr}="{path}?v={digest}"'
    return re.sub(r'\b(href|src)="((?:css|js)/[^"?#]+\.(?:css|js))"', fix, html)


def rewrite_paths(html: str, depth: int) -> str:
    if depth == 0:
        return html
    prefix = '../' * depth

    def local(u: str) -> bool:
        return not re.match(r'^(?:[a-z]+:|#|/|\.\./|\{)', u)

    def fix_attr(m):
        attr, val = m.group(1), m.group(2)
        if attr == 'srcset':
            parts = []
            for item in val.split(','):
                item = item.strip()
                url, _, rest = item.partition(' ')
                parts.append((prefix + url if local(url) else url) + (' ' + rest if rest else ''))
            return f'{attr}="{", ".join(parts)}"'
        return f'{attr}="{prefix + val if local(val) else val}"'
    pattern = r'\b(' + '|'.join(re.escape(a) for a in URL_ATTRS) + r')="([^"]*)"'
    html = re.sub(pattern, fix_attr, html)
    # the import map points into vendor/
    html = html.replace('"./vendor/', f'"{prefix}vendor/').replace('"./js/', f'"{prefix}js/')
    return html


def parse_page(text: str) -> tuple[dict, str]:
    m = re.match(r'\s*<!--(.*?)-->', text, re.S)
    meta = {}
    if m:
        for line in m.group(1).strip().splitlines():
            k, _, v = line.partition(':')
            if k.strip():
                meta[k.strip()] = v.strip()
        text = text[m.end():]
    return meta, text


def render(meta: dict, body: str, rel: str) -> str:
    depth = rel.count('/')
    body = expand_blocks(body)
    body = replace_orbs(body)
    has_x3d = 'data-x3d=' in body
    loader = LOADER if meta.get('loader') == 'yes' else ''
    page = f'''{head(meta, has_x3d)}
<body data-page="{meta.get("nav", "")}" class="page-{meta.get("nav", "")}">
{CHROME_TOP}
{loader}
{masthead(meta.get("nav", ""))}
<main id="main" tabindex="-1">
{body.strip()}
{next_sheet(meta.get("nav", ""), rel)}
</main>
{footer(meta)}
{scripts(has_x3d)}
</body>
</html>
'''
    page = add_image_attrs(page)
    page = version_assets(page)
    page = rewrite_paths(page, depth)
    return page


# ---------------------------------------------------------------------------
# Checks
# ---------------------------------------------------------------------------
def check(pages: dict[str, str]) -> list[str]:
    problems = []
    ids = {rel: set(re.findall(r'\bid="([^"]+)"', html)) for rel, html in pages.items()}
    for rel, html in pages.items():
        base = (OUT / rel).parent
        low = re.sub(r'<svg class="mast-drawing".*?</svg>', '', html, flags=re.S).lower()
        for word in BANNED:
            if re.search(r'(?<![a-z])' + re.escape(word) + r'(?![a-z])', low):
                problems.append(f'{rel}: contains banned text "{word}"')
        for attr, url in re.findall(r'\b(href|src)="([^"]+)"', html):
            if re.match(r'^(?:[a-z]+:|//)', url):
                continue
            path, _, frag = url.partition('#')
            path = path.partition('?')[0]
            if path:
                target = (base / path).resolve()
                if not target.exists():
                    problems.append(f'{rel}: missing {attr} target {url}')
                    continue
                if frag and target.suffix == '.html':
                    trel = str(target.relative_to(OUT))
                    if trel in ids and frag not in ids[trel]:
                        problems.append(f'{rel}: missing anchor {url}')
            elif frag and frag not in ids[rel]:
                problems.append(f'{rel}: missing in-page anchor #{frag}')
    return problems


def main() -> int:
    pages: dict[str, str] = {}
    for src in sorted(SRC.rglob('*.html')):
        rel = str(src.relative_to(SRC))
        meta, body = parse_page(src.read_text())
        pages[rel] = render(meta, body, rel)
    for i, s in enumerate(SECTORS):
        meta, body = sector_page(i, s)
        rel = f'work/{s["slug"]}.html'
        pages[rel] = render(meta, body, rel)
    for rel, html in pages.items():
        dest = OUT / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(html)
    problems = check(pages)
    print(f'Built {len(pages)} pages into {OUT.relative_to(HERE)}/')
    for p in problems:
        print('  !', p)
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())
