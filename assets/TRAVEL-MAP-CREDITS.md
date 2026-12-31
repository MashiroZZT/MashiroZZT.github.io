# Travel atlas

The map and globe share outlines from [Natural Earth 1:110m land](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_land.geojson), a [public domain dataset](https://www.naturalearthdata.com/about/terms-of-use/) whose authors include Tom Patterson and Nathaniel Vaughn Kelso.

## Reading the atlas

Zitao Zhang supplied the places and flight records. Chengdu is his hometown. Seattle and New York mark where he studied and lived. Points indicate approximate city or regional centers, including Lofoten and Yellowstone. Washington, DC, Salt Lake City and Charleston, South Carolina correspond to the original DC, SLC and Charleston labels.

The flat map uses the Equal Earth projection. Closely spaced markers have fine lines pointing to their geographic positions. The orthographic globe uses dots sampled from the same coastlines. Both run locally without a map API or remote tiles.

A route connects two destinations in the recorded direction. Curves illustrate connections, with no inferred dates, sequence of travel or detailed flight tracks. On place pages without recorded flights the nearby places are ordered by geographic distance.

## Software

The flat map uses [GSAP 3.13.0](https://github.com/greensock/GSAP/blob/3.13.0/dist/gsap.min.js) for pan and zoom transitions. The [GSAP license](https://gsap.com/standard-license) applies. The original copyright and license notice remain in the local copy.

## Illustrations and photographs

The wide (1672 × 941) and vertical (864 × 1821) illustrations of Lofoten, Seattle and New York were made with OpenAI image generation. The website draws the moving aurora and star trails in a canvas layer. The [photography collection](../#photography) displays the existing photographs by Zitao Zhang. Campus images have [separate credits and licenses](CAMPUS-CREDITS.md).
