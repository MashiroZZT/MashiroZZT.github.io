# Travel atlas

The map and globe share outlines from [Natural Earth 1:110m land](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_land.geojson), a [public domain dataset](https://www.naturalearthdata.com/about/terms-of-use/) whose authors include Tom Patterson and Nathaniel Vaughn Kelso.

## Night map

The flat map combines Natural Earth's 1:50m [shaded relief](https://github.com/nvkelso/natural-earth-raster/tree/f04832c819e7a203d159dffe93cd9245332d6b33/50m_rasters/SR_50M) and [Gray Earth with ocean bottom](https://github.com/nvkelso/natural-earth-raster/tree/f04832c819e7a203d159dffe93cd9245332d6b33/50m_rasters/GRAY_50M_SR_OB) with the [2016 Black Marble](https://visibleearth.nasa.gov/images/144898) night lights from NASA Earth Observatory. The [3 km image](https://github.com/vvanhee/earth-wallpaper/blob/b33f6bfd508b9fd7e4b8774a5ea3761bc01e2955/BlackMarble_2016_3km.jpg) uses Suomi NPP VIIRS Day/Night Band observations.

The layers were reprojected to Equal Earth, recolored, and combined into a single local image. The warm lights show the distribution of nighttime illumination in 2016. The interactive stars and flight paths come from Zitao's travel records.

## Reading the atlas

Zitao Zhang supplied the places and flight records. Chengdu is his hometown. Seattle and New York mark where he studied and lived. Points indicate approximate city or regional centers, including Lofoten and Yellowstone. Washington, DC, Salt Lake City and Charleston, South Carolina correspond to the original DC, SLC and Charleston labels.

The flat map uses the Equal Earth projection. Closely spaced markers have fine lines pointing to their geographic positions. The orthographic globe uses dots sampled from the same coastlines. Both run locally without a map API or remote tiles.

A route connects two destinations in the recorded direction. Curves illustrate connections, with no inferred dates, sequence of travel or detailed flight tracks. On place pages without recorded flights the nearby places are ordered by geographic distance.

## Software

The flat map uses [GSAP 3.13.0](https://github.com/greensock/GSAP/blob/3.13.0/dist/gsap.min.js) for pan and zoom transitions. The [GSAP license](https://gsap.com/standard-license) applies. The original copyright and license notice remain in the local copy.

## Cover photography

The homepage uses three locally hosted photographs. The files were cropped, downsized and encoded for landscape and portrait screens. The aurora in the Lofoten photograph is real. The moving light, stars and meteors are separate canvas effects.

- **Flakstad, Lofoten, Norway** by [Johannes Groll](https://unsplash.com/photos/upXoQv5GAr8), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). [Wikimedia Commons record](https://commons.wikimedia.org/wiki/File:Lofoten,_Norway_(Unsplash).jpg) · [5059 × 2846 source](https://github.com/bjarneo/various-themes/blob/069a3efffd312287ff8dbde853365980e55f54b0/fjord/night/backgrounds/3-lofoten-aurora-fjord.jpg).
- **Space Needle, Seattle** · [5520 × 3680 source](https://github.com/tallyfy/denizen-assets/blob/909730c2149f7e526459c448e10b2b38a0ee61d9/assets/US-SE-2.jpg).
- **Lower Manhattan, New York** · [5577 × 3718 source](https://github.com/tallyfy/denizen-assets/blob/909730c2149f7e526459c448e10b2b38a0ee61d9/assets/US-NYC-1.jpg).

The Seattle and New York photographs come from Unsplash via [Tallyfy Denizen Assets](https://github.com/tallyfy/denizen-assets/blob/909730c2149f7e526459c448e10b2b38a0ee61d9/README.md#L233-L243) under the [Unsplash License](https://unsplash.com/license). The collection does not identify the individual photographers for these two images.

Zitao Zhang took the photographs in the [photography collection](../#photography). Campus images have [separate credits and licenses](CAMPUS-CREDITS.md).
