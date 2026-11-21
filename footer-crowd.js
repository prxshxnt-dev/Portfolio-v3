/* ============================================================================
   Hand-Drawn Black-and-White Cartoon Crowd Footer
   17 original ink-illustrated characters standing together across the footer:
   women, men, elderly characters, children, and the woman holding a phone.
   Excludes the central black-shirt / yellow-glasses standing figure.
   ============================================================================ */
(function () {
  'use strict';

  var reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  var INK = '#121211';
  var PAPER = '#ffffff';
  var SHADE_LIGHT = '#efeee9';
  var SHADE_MID = '#dcdbd5';
  var SHADE_DARK = '#262624';

  function wrapSvg(bodyMarkup, title, viewHeight) {
    var vh = viewHeight || 260;
    return (
      '<svg class="fc-svg" viewBox="0 0 180 ' + vh + '" xmlns="http://www.w3.org/2000/svg" role="presentation" aria-hidden="true">' +
      (title ? '<title>' + title + '</title>' : '') +
      '<g class="fc-body" fill="none" stroke="' + INK + '" stroke-linecap="round" stroke-linejoin="round">' +
      bodyMarkup +
      '</g></svg>'
    );
  }

  function lowerTrousers(fill, xL, xR) {
    var l = xL || 42;
    var r = xR || 138;
    return (
      '<path d="M' + l + ' 254 L' + r + ' 254 L' + (r - 4) + ' 390 L98 390 L90 310 L82 390 L' + (l + 4) + ' 390 Z" fill="' + fill + '" stroke="' + INK + '" stroke-width="2.8"/>' +
      '<path d="M' + (l + 2) + ' 256 L' + (r - 2) + ' 256" stroke="' + INK + '" stroke-width="2.4"/>' +
      '<path d="M90 256 L90 310" stroke="' + INK + '" stroke-width="2.2"/>' +
      '<path d="M' + (l + 14) + ' 290 L' + (l + 18) + ' 365 M' + (r - 14) + ' 290 L' + (r - 18) + ' 365" stroke="' + (fill === SHADE_DARK ? PAPER : INK) + '" stroke-width="1.3" opacity="0.35"/>'
    );
  }

  function lowerSareeDrape() {
    return (
      '<path d="M40 254 L140 254 L146 390 L34 390 Z" fill="' + SHADE_DARK + '" stroke="' + INK + '" stroke-width="2.8"/>' +
      '<path d="M76 256 L70 390 M90 256 L90 390 M104 256 L110 390" stroke="' + PAPER + '" stroke-width="1.6" opacity="0.65"/>' +
      '<path d="M40 256 L140 256" stroke="' + PAPER + '" stroke-width="1.8" opacity="0.7"/>'
    );
  }

  function lowerKurtaLegs() {
    return (
      '<path d="M52 314 L128 314 L124 390 L97 390 L90 342 L83 390 L56 390 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.6"/>' +
      '<path d="M39 254 L141 254 L145 322 C122 328 58 328 35 322 Z" fill="' + SHADE_LIGHT + '" stroke="' + INK + '" stroke-width="2.7"/>' +
      '<path d="M98 254 L124 254 L120 318 L94 318 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.1"/>' +
      '<path d="M106 256 L102 316 M115 256 L112 316" stroke="' + INK + '" stroke-width="1.2" opacity="0.45"/>'
    );
  }

  function lowerSkirt(fill) {
    return (
      '<path d="M41 254 L139 254 L148 390 L32 390 Z" fill="' + fill + '" stroke="' + INK + '" stroke-width="2.8"/>' +
      '<path d="M41 256 L139 256" stroke="' + INK + '" stroke-width="2.4"/>' +
      '<path d="M68 264 L62 384 M90 262 L90 384 M112 264 L118 384" stroke="' + (fill === SHADE_DARK ? PAPER : INK) + '" stroke-width="1.4" opacity="0.4"/>'
    );
  }

  function eyesBlock(lx, rx, y, opts) {
    opts = opts || {};
    var r = opts.r || 3.1;
    var smileEyes = opts.happy;
    var glasses = opts.glasses; // 'round' | 'rect' | 'wire'
    var lashes = opts.lashes;
    var lookX = opts.lookX || 0;
    var lookY = opts.lookY || 0;
    var out = '<g class="fc-eyes">';

    if (smileEyes) {
      out +=
        '<path d="M' + (lx - 5) + ' ' + (y + 1) + ' Q' + lx + ' ' + (y - 5.5) + ' ' + (lx + 5) + ' ' + (y + 1) + '" stroke="' + INK + '" stroke-width="2.4" fill="none"/>' +
        '<path d="M' + (rx - 5) + ' ' + (y + 1) + ' Q' + rx + ' ' + (y - 5.5) + ' ' + (rx + 5) + ' ' + (y + 1) + '" stroke="' + INK + '" stroke-width="2.4" fill="none"/>';
    } else {
      // Crisp comic sclera + dark iris + tiny white specular catchlight + upper eyelid stroke
      out +=
        '<ellipse cx="' + lx + '" cy="' + y + '" rx="' + (r + 2.4) + '" ry="' + (r + 1.2) + '" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="1.8"/>' +
        '<ellipse cx="' + rx + '" cy="' + y + '" rx="' + (r + 2.4) + '" ry="' + (r + 1.2) + '" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="1.8"/>' +
        '<circle cx="' + (lx + lookX) + '" cy="' + (y + lookY) + '" r="' + r + '" fill="' + INK + '" stroke="none"/>' +
        '<circle cx="' + (rx + lookX) + '" cy="' + (y + lookY) + '" r="' + r + '" fill="' + INK + '" stroke="none"/>' +
        '<circle cx="' + (lx + lookX - 1.1) + '" cy="' + (y + lookY - 1.1) + '" r="1.05" fill="' + PAPER + '" stroke="none"/>' +
        '<circle cx="' + (rx + lookX - 1.1) + '" cy="' + (y + lookY - 1.1) + '" r="1.05" fill="' + PAPER + '" stroke="none"/>' +
        '<path d="M' + (lx - 6.5) + ' ' + (y - 2.2) + ' Q' + lx + ' ' + (y - 5.8) + ' ' + (lx + 6.5) + ' ' + (y - 1.8) + '" stroke="' + INK + '" stroke-width="2.1"/>' +
        '<path d="M' + (rx - 6.5) + ' ' + (y - 1.8) + ' Q' + rx + ' ' + (y - 5.8) + ' ' + (rx + 6.5) + ' ' + (y - 2.2) + '" stroke="' + INK + '" stroke-width="2.1"/>';
      if (lashes) {
        out +=
          '<path d="M' + (lx - 6) + ' ' + (y - 2.4) + ' L' + (lx - 8.5) + ' ' + (y - 4.8) + '" stroke="' + INK + '" stroke-width="1.6"/>' +
          '<path d="M' + (rx + 6) + ' ' + (y - 2.4) + ' L' + (rx + 8.5) + ' ' + (y - 4.8) + '" stroke="' + INK + '" stroke-width="1.6"/>';
      }
    }
    out += '</g>';

    if (glasses === 'round') {
      out +=
        '<circle cx="' + lx + '" cy="' + y + '" r="10.5" fill="rgba(255,255,255,0.22)" stroke="' + INK + '" stroke-width="2.1"/>' +
        '<circle cx="' + rx + '" cy="' + y + '" r="10.5" fill="rgba(255,255,255,0.22)" stroke="' + INK + '" stroke-width="2.1"/>' +
        '<path d="M' + (lx + 10.5) + ' ' + (y - 0.5) + ' Q90 ' + (y - 3) + ' ' + (rx - 10.5) + ' ' + (y - 0.5) + '" stroke="' + INK + '" stroke-width="2"/>' +
        '<path d="M' + (lx - 10.5) + ' ' + (y - 1) + ' L' + (lx - 17) + ' ' + (y - 3) + ' M' + (rx + 10.5) + ' ' + (y - 1) + ' L' + (rx + 17) + ' ' + (y - 3) + '" stroke="' + INK + '" stroke-width="1.8"/>';
    } else if (glasses === 'rect') {
      out +=
        '<rect x="' + (lx - 11.5) + '" y="' + (y - 8) + '" width="23" height="15.5" rx="4" fill="rgba(255,255,255,0.2)" stroke="' + INK + '" stroke-width="2.2"/>' +
        '<rect x="' + (rx - 11.5) + '" y="' + (y - 8) + '" width="23" height="15.5" rx="4" fill="rgba(255,255,255,0.2)" stroke="' + INK + '" stroke-width="2.2"/>' +
        '<path d="M' + (lx + 11.5) + ' ' + (y - 1.5) + ' L' + (rx - 11.5) + ' ' + (y - 1.5) + '" stroke="' + INK + '" stroke-width="2.1"/>';
    } else if (glasses === 'wire') {
      out +=
        '<ellipse cx="' + lx + '" cy="' + (y + 1) + '" rx="10" ry="8.5" fill="rgba(255,255,255,0.18)" stroke="' + INK + '" stroke-width="1.6"/>' +
        '<ellipse cx="' + rx + '" cy="' + (y + 1) + '" rx="10" ry="8.5" fill="rgba(255,255,255,0.18)" stroke="' + INK + '" stroke-width="1.6"/>' +
        '<path d="M' + (lx + 10) + ' ' + (y - 0.5) + ' Q90 ' + (y - 2.5) + ' ' + (rx - 10) + ' ' + (y - 0.5) + '" stroke="' + INK + '" stroke-width="1.5"/>';
    }
    return out;
  }

  /* --------------------------------------------------------------------------
     17 Original Hand-Drawn Black-and-White Ink Cartoon Characters
     -------------------------------------------------------------------------- */

  // 1. Woman holding a smartphone (featured front-row character)
  function svgWomanPhone() {
    return wrapSvg(
      // Back wavy dark hair silhouette
      '<path d="M52 72 C42 96 42 132 50 156 L130 156 C138 132 138 96 128 72 Z" fill="' + INK + '" stroke="' + INK + '" stroke-width="2.6"/>' +
      // Denim jacket over white tee torso
      '<path d="M40 258 L44 166 C46 144 62 134 76 131 L104 131 C118 134 134 144 136 166 L140 258 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.8"/>' +
      // Open jacket panels (ink-shaded charcoal/light gray contrast)
      '<path d="M44 166 C46 144 62 134 75 132 L78 258 L40 258 Z" fill="' + SHADE_MID + '" stroke="' + INK + '" stroke-width="2.6"/>' +
      '<path d="M136 166 C134 144 118 134 105 132 L102 258 L140 258 Z" fill="' + SHADE_MID + '" stroke="' + INK + '" stroke-width="2.6"/>' +
      // Jacket collar lapels & pocket stitching
      '<path d="M74 132 L64 156 L77 166 M106 132 L116 156 L103 166" stroke="' + INK + '" stroke-width="2.2"/>' +
      '<rect x="52" y="182" width="18" height="18" rx="2" fill="' + SHADE_LIGHT + '" stroke="' + INK + '" stroke-width="1.7"/>' +
      '<path d="M52 187 L70 187 M78 148 Q90 154 102 148" stroke="' + INK + '" stroke-width="1.8"/>' +
      // Neck
      '<path d="M80 118 L80 138 Q90 144 100 138 L100 118 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.4"/>' +
      '<path d="M82 123 Q90 128 98 123" stroke="' + INK + '" stroke-width="1.5" opacity="0.55"/>' +
      // Head group
      '<g class="fc-head">' +
        // Ears
        '<path d="M59 84 C53 84 53 98 60 99" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2"/>' +
        '<path d="M121 84 C127 84 127 98 120 99" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2"/>' +
        // Face contour
        '<path d="M60 72 C60 44 120 44 120 72 C121 98 109 121 90 122 C71 121 59 98 60 72 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.6"/>' +
        // Expressive brows
        '<path d="M69 75 Q76 70 83 74" stroke="' + INK + '" stroke-width="2.1"/>' +
        '<path d="M97 74 Q104 70 111 75" stroke="' + INK + '" stroke-width="2.1"/>' +
        // Eyes looking slightly toward phone
        eyesBlock(76, 104, 85, { r: 2.9, lashes: true, lookX: 1.5, lookY: 0.8 }) +
        // Nose & warm engaged smile
        '<path d="M90 88 C92 94 91 98 87 99" stroke="' + INK + '" stroke-width="1.8"/>' +
        '<path d="M81 107 Q90 113 100 106" stroke="' + INK + '" stroke-width="2.2"/>' +
        '<path d="M87 112 Q91 114 94 112" stroke="' + INK + '" stroke-width="1.3" opacity="0.5"/>' +
        // Lush black ink hair bangs & waves with white comic shine lines
        '<path d="M54 88 C50 56 64 34 90 33 C116 34 130 56 126 88 C122 68 112 58 98 55 C86 63 72 67 60 76 Z" fill="' + INK + '" stroke="' + INK + '" stroke-width="2.4"/>' +
        '<path d="M67 49 Q80 41 94 44 M102 45 Q113 49 119 60" stroke="' + PAPER + '" stroke-width="1.7"/>' +
        '<path d="M52 108 C47 122 49 138 56 150 M128 106 C133 122 131 138 124 148" stroke="' + PAPER + '" stroke-width="1.4" opacity="0.65"/>' +
      '</g>' +
      // Raised forearm + hand holding smartphone (animated subtly!)
      '<g class="fc-hand fc-hand-phone">' +
        '<path d="M132 178 C142 192 146 212 138 228 L120 220 C125 208 123 196 118 186" fill="' + SHADE_MID + '" stroke="' + INK + '" stroke-width="2.4"/>' +
        // Smartphone body
        '<rect x="115" y="148" width="26" height="44" rx="4.5" transform="rotate(-11 128 170)" fill="' + INK + '" stroke="' + INK + '" stroke-width="2.2"/>' +
        '<rect x="118.5" y="153" width="19" height="33" rx="2" transform="rotate(-11 128 170)" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="1.2"/>' +
        // Camera module dot + hand fingers wrapping phone
        '<circle cx="122" cy="154" r="1.4" fill="' + INK + '" stroke="none"/>' +
        '<path d="M114 181 C111 186 114 195 123 196 L136 193 C142 191 143 181 138 176" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2"/>' +
        '<path d="M119 183 L127 182 M119 188 L128 187" stroke="' + INK + '" stroke-width="1.5"/>' +
      '</g>',
      'Woman holding a phone'
    );
  }

  // 2. Cheerful Child — Girl with two puff pigtails & plush teddy bear
  function svgGirlTeddy() {
    return wrapSvg(
      // Twin puff pigtails behind head
      '<circle cx="52" cy="70" r="18" fill="' + INK + '" stroke="' + INK + '" stroke-width="2.4"/>' +
      '<circle cx="128" cy="70" r="18" fill="' + INK + '" stroke="' + INK + '" stroke-width="2.4"/>' +
      '<path d="M44 63 Q50 57 58 61 M122 61 Q130 57 136 63" stroke="' + PAPER + '" stroke-width="1.5"/>' +
      // Hair tie bows
      '<circle cx="64" cy="72" r="4" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2"/>' +
      '<circle cx="116" cy="72" r="4" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2"/>' +
      // Striped t-shirt & dungaree overalls
      '<path d="M48 258 L52 174 C54 152 68 144 90 144 C112 144 126 152 128 174 L132 258 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.8"/>' +
      '<path d="M53 166 L127 166 M52 178 L128 178 M51 190 L129 190" stroke="' + INK + '" stroke-width="1.5" opacity="0.45"/>' +
      // Overalls bib & straps
      '<path d="M66 146 L76 146 L76 178 L104 178 L104 146 L114 146 L118 258 L62 258 Z" fill="' + SHADE_LIGHT + '" stroke="' + INK + '" stroke-width="2.4"/>' +
      '<circle cx="71" cy="182" r="2.6" fill="' + INK + '" stroke="none"/>' +
      '<circle cx="109" cy="182" r="2.6" fill="' + INK + '" stroke="none"/>' +
      // Neck
      '<path d="M82 132 L82 148 Q90 152 98 148 L98 132 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2"/>' +
      // Child Head
      '<g class="fc-head">' +
        '<circle cx="90" cy="96" r="32" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.6"/>' +
        // Cute rounded bangs
        '<path d="M58 92 C58 60 122 60 122 92 C115 79 104 75 90 77 C76 75 65 79 58 92 Z" fill="' + INK + '" stroke="' + INK + '" stroke-width="2.2"/>' +
        '<path d="M74 68 Q90 62 106 68" stroke="' + PAPER + '" stroke-width="1.6"/>' +
        // Eyebrows & joyful sparkling eyes
        '<path d="M72 86 Q77 83 82 86 M98 86 Q103 83 108 86" stroke="' + INK + '" stroke-width="1.8"/>' +
        eyesBlock(77, 103, 96, { r: 3.2, lashes: true }) +
        // Rosy ink hatch cheeks + button nose + delighted grin
        '<path d="M67 104 L70 107 M71 104 L74 107 M106 104 L109 107 M110 104 L113 107" stroke="' + INK + '" stroke-width="1.2" opacity="0.45"/>' +
        '<path d="M89 101 Q91 103 89 105" stroke="' + INK + '" stroke-width="1.7"/>' +
        '<path d="M78 109 Q90 122 102 109 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2"/>' +
      '</g>' +
      // Hugged plush teddy bear gently bobbing
      '<g class="fc-hand fc-hand-prop">' +
        '<circle cx="109" cy="186" r="7.5" fill="' + SHADE_MID + '" stroke="' + INK + '" stroke-width="2"/>' +
        '<circle cx="131" cy="186" r="7.5" fill="' + SHADE_MID + '" stroke="' + INK + '" stroke-width="2"/>' +
        '<circle cx="120" cy="200" r="17" fill="' + SHADE_MID + '" stroke="' + INK + '" stroke-width="2.3"/>' +
        '<ellipse cx="120" cy="228" rx="18" ry="18" fill="' + SHADE_MID + '" stroke="' + INK + '" stroke-width="2.3"/>' +
        '<ellipse cx="120" cy="204" rx="7" ry="5.5" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="1.5"/>' +
        '<circle cx="114" cy="196" r="1.8" fill="' + INK + '" stroke="none"/>' +
        '<circle cx="126" cy="196" r="1.8" fill="' + INK + '" stroke="none"/>' +
        '<circle cx="120" cy="202" r="2" fill="' + INK + '" stroke="none"/>' +
        // Little hugging arm over teddy
        '<path d="M98 205 C106 212 118 214 128 210" fill="none" stroke="' + INK + '" stroke-width="7.5"/>' +
        '<path d="M98 205 C106 212 118 214 128 210" fill="none" stroke="' + PAPER + '" stroke-width="3.5"/>' +
      '</g>',
      'Child holding a teddy bear'
    );
  }

  // 3. Elderly Grandmother with silver bun, spectacles & bordered saree
  function svgElderGrandmother() {
    return wrapSvg(
      // Low silver bun behind head
      '<circle cx="90" cy="40" r="16" fill="' + SHADE_MID + '" stroke="' + INK + '" stroke-width="2.4"/>' +
      '<path d="M81 36 Q90 30 99 36 M83 43 Q90 39 97 43" stroke="' + INK + '" stroke-width="1.3" opacity="0.6"/>' +
      // Saree & blouse torso
      '<path d="M38 258 L44 166 C47 143 66 132 90 132 C114 132 133 143 136 166 L142 258 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.8"/>' +
      // Saree pallu diagonal drape across shoulder with decorative hand-drawn border
      '<path d="M62 135 L138 228 L138 258 L78 258 L44 176 Z" fill="' + SHADE_LIGHT + '" stroke="' + INK + '" stroke-width="2.4"/>' +
      '<path d="M58 139 L136 234" stroke="' + INK + '" stroke-width="2"/>' +
      '<path d="M51 146 L129 242" stroke="' + INK + '" stroke-width="1.6" stroke-dasharray="4 4"/>' +
      '<path d="M74 148 L128 212 M84 142 L134 202" stroke="' + INK + '" stroke-width="1.3" opacity="0.5"/>' +
      // Neck
      '<path d="M80 118 L80 138 Q90 144 100 138 L100 118 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.3"/>' +
      // Head
      '<g class="fc-head">' +
        '<path d="M58 84 C52 85 52 99 59 100" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.1"/>' +
        '<path d="M122 84 C128 85 128 99 121 100" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.1"/>' +
        // Earrings
        '<circle cx="57" cy="102" r="2.6" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="1.7"/>' +
        '<circle cx="123" cy="102" r="2.6" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="1.7"/>' +
        // Face
        '<path d="M59 74 C59 46 121 46 121 74 C121 100 110 122 90 123 C70 122 59 100 59 74 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.6"/>' +
        // Parted silver-gray hair
        '<path d="M57 82 C55 52 72 39 90 41 C108 39 125 52 123 82 C117 65 104 57 90 54 C76 57 63 65 57 82 Z" fill="' + SHADE_MID + '" stroke="' + INK + '" stroke-width="2.3"/>' +
        '<path d="M90 42 L90 54 M66 56 Q78 50 86 52 M94 52 Q104 50 114 56" stroke="' + INK + '" stroke-width="1.4" opacity="0.65"/>' +
        // Bindi & gentle forehead smile lines
        '<circle cx="90" cy="69" r="2.3" fill="' + INK + '" stroke="none"/>' +
        '<path d="M70 76 Q76 73 82 75 M98 75 Q104 73 110 76" stroke="' + INK + '" stroke-width="1.8"/>' +
        eyesBlock(76, 104, 85, { r: 2.6, glasses: 'wire' }) +
        // Gentle laugh lines & warm grandmother smile
        '<path d="M90 86 C92 93 91 98 87 99" stroke="' + INK + '" stroke-width="1.7"/>' +
        '<path d="M72 99 C70 104 71 108 74 111 M108 99 C110 104 109 108 106 111" stroke="' + INK + '" stroke-width="1.2" opacity="0.5"/>' +
        '<path d="M79 106 Q90 115 101 106" stroke="' + INK + '" stroke-width="2.2"/>' +
      '</g>',
      'Elderly grandmother in saree'
    );
  }

  // 4. Elderly Grandfather with white mustache, round glasses & walking cane
  function svgElderGrandfather() {
    return wrapSvg(
      lowerTrousers(SHADE_MID, 40, 140) +
      // Knit cardigan over buttoned collar shirt
      '<path d="M36 258 L42 162 C45 140 64 130 90 130 C116 130 135 140 138 162 L144 258 Z" fill="' + SHADE_LIGHT + '" stroke="' + INK + '" stroke-width="2.8"/>' +
      // Inner shirt V-opening & buttons
      '<path d="M74 132 L90 176 L106 132 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2"/>' +
      '<path d="M90 176 L90 258" stroke="' + INK + '" stroke-width="2.1"/>' +
      '<circle cx="96" cy="190" r="2.2" fill="' + INK + '" stroke="none"/>' +
      '<circle cx="96" cy="212" r="2.2" fill="' + INK + '" stroke="none"/>' +
      '<circle cx="96" cy="234" r="2.2" fill="' + INK + '" stroke="none"/>' +
      // Neck
      '<path d="M79 116 L79 138 Q90 144 101 138 L101 116 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.3"/>' +
      // Head
      '<g class="fc-head">' +
        '<path d="M58 82 C51 83 51 99 59 101" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2"/>' +
        '<path d="M122 82 C129 83 129 99 121 101" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2"/>' +
        // Balding dome + warm weathered face
        '<path d="M59 74 C59 42 121 42 121 74 C121 101 111 122 90 124 C69 122 59 101 59 74 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.6"/>' +
        // Side tufts of white hair
        '<path d="M55 78 C52 64 57 54 65 55 C62 63 62 72 60 80 Z" fill="' + SHADE_MID + '" stroke="' + INK + '" stroke-width="2"/>' +
        '<path d="M125 78 C128 64 123 54 115 55 C118 63 118 72 120 80 Z" fill="' + SHADE_MID + '" stroke="' + INK + '" stroke-width="2"/>' +
        // Forehead lines & bushy silver brows
        '<path d="M76 58 Q90 56 104 58 M79 64 Q90 62 101 64" stroke="' + INK + '" stroke-width="1.2" opacity="0.45"/>' +
        '<path d="M68 74 Q76 70 84 74" stroke="' + INK + '" stroke-width="2.7"/>' +
        '<path d="M96 74 Q104 70 112 74" stroke="' + INK + '" stroke-width="2.7"/>' +
        eyesBlock(76, 104, 85, { r: 2.5, glasses: 'round' }) +
        // Nose
        '<path d="M90 85 C93 92 92 97 86 98" stroke="' + INK + '" stroke-width="1.9"/>' +
        // Classic thick curved grandfather mustache
        '<path d="M72 107 C76 99 86 99 90 103 C94 99 104 99 108 107 C101 109 94 108 90 106 C86 108 79 109 72 107 Z" fill="' + SHADE_MID + '" stroke="' + INK + '" stroke-width="2"/>' +
        // Kind smile underneath mustache
        '<path d="M83 113 Q90 117 97 113" stroke="' + INK + '" stroke-width="1.8"/>' +
      '</g>' +
      // Walking cane held calmly at right side
      '<g class="fc-hand fc-hand-prop">' +
        '<path d="M132 184 C132 172 146 172 146 184 L146 390" stroke="' + INK + '" stroke-width="5.2" fill="none"/>' +
        '<path d="M132 184 C132 172 146 172 146 184 L146 390" stroke="' + SHADE_LIGHT + '" stroke-width="1.5" fill="none"/>' +
        '<ellipse cx="141" cy="184" rx="8" ry="6.5" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2"/>' +
      '</g>',
      'Elderly grandfather with walking cane',
      390
    );
  }

  // 5. Young Man with Over-Ear Headphones & Thick Curly Hair
  function svgManHeadphones() {
    return wrapSvg(
      lowerTrousers(SHADE_DARK, 40, 140) +
      // Oversized striped streetwear tee
      '<path d="M36 258 L40 162 C44 140 62 132 90 132 C118 132 136 140 140 162 L144 258 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.8"/>' +
      '<path d="M41 174 L139 174 M39 194 L141 194 M38 214 L142 214 M37 234 L143 234" stroke="' + INK + '" stroke-width="2.4"/>' +
      '<path d="M74 133 Q90 147 106 133" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.4"/>' +
      // Neck
      '<path d="M80 117 L80 137 Q90 143 100 137 L100 117 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.3"/>' +
      // Head + curls + headphones
      '<g class="fc-head">' +
        // Headphone band arching over curls
        '<path d="M51 86 C48 34 132 34 129 86" stroke="' + INK + '" stroke-width="5.2" fill="none"/>' +
        '<path d="M51 86 C48 34 132 34 129 86" stroke="' + PAPER + '" stroke-width="1.4" fill="none" stroke-dasharray="18 200"/>' +
        // Face
        '<path d="M60 72 C60 45 120 45 120 72 C120 99 109 121 90 122 C71 121 60 99 60 72 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.6"/>' +
        // Big bouncy ink curls
        '<path d="M56 78 C49 66 56 50 68 48 C72 37 88 34 98 40 C112 36 125 48 122 61 C128 67 127 77 121 82 C117 69 108 62 96 63 C85 57 73 61 63 72 Z" fill="' + INK + '" stroke="' + INK + '" stroke-width="2.3"/>' +
        '<path d="M68 50 Q76 44 84 48 M94 46 Q104 44 112 52" stroke="' + PAPER + '" stroke-width="1.6"/>' +
        // Over-ear headphone cups
        '<rect x="47" y="75" width="12" height="26" rx="5.5" fill="' + SHADE_DARK + '" stroke="' + INK + '" stroke-width="2.2"/>' +
        '<rect x="121" y="75" width="12" height="26" rx="5.5" fill="' + SHADE_DARK + '" stroke="' + INK + '" stroke-width="2.2"/>' +
        // Relaxed happy eyebrows & eyes
        '<path d="M69 75 Q76 71 83 74 M97 74 Q104 71 111 75" stroke="' + INK + '" stroke-width="2.2"/>' +
        eyesBlock(76, 104, 85, { r: 2.9 }) +
        // Nose + easygoing grin
        '<path d="M90 87 L92 96 L87 97" stroke="' + INK + '" stroke-width="1.8"/>' +
        '<path d="M79 105 Q90 114 102 105" stroke="' + INK + '" stroke-width="2.3"/>' +
      '</g>',
      'Young man with headphones',
      390
    );
  }

  // 6. Woman with High Bun & Draped Saree
  function svgWomanBunSaree() {
    return wrapSvg(
      lowerSareeDrape() +
      // High neat ink bun
      '<circle cx="90" cy="30" r="15" fill="' + INK + '" stroke="' + INK + '" stroke-width="2.4"/>' +
      '<path d="M81 26 Q90 21 99 26" stroke="' + PAPER + '" stroke-width="1.5"/>' +
      // Blouse + crisp saree drape
      '<path d="M40 258 L46 164 C49 143 66 133 90 133 C114 133 131 143 134 164 L140 258 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.8"/>' +
      '<path d="M46 164 L66 135 L118 258 L40 258 Z" fill="' + SHADE_DARK + '" stroke="' + INK + '" stroke-width="2.4"/>' +
      '<path d="M60 140 L110 256" stroke="' + PAPER + '" stroke-width="1.8"/>' +
      '<path d="M53 150 L98 256" stroke="' + PAPER + '" stroke-width="1.3" opacity="0.65"/>' +
      // Neck + delicate necklace
      '<path d="M81 118 L81 138 Q90 144 99 138 L99 118 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2"/>' +
      '<path d="M77 136 Q90 148 103 136" stroke="' + INK + '" stroke-width="1.6"/>' +
      '<circle cx="90" cy="143" r="2.2" fill="' + INK + '" stroke="none"/>' +
      // Head
      '<g class="fc-head">' +
        '<path d="M60 84 C54 85 54 98 60 99 M120 84 C126 85 126 98 120 99" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.1"/>' +
        '<path d="M56 101 L56 108 M124 101 L124 108" stroke="' + INK + '" stroke-width="1.8"/>' +
        '<path d="M60 72 C60 45 120 45 120 72 C120 99 109 121 90 122 C71 121 60 99 60 72 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.6"/>' +
        '<path d="M58 80 C57 50 74 39 90 41 C106 39 123 50 122 80 C116 63 104 56 90 54 C76 56 64 63 58 80 Z" fill="' + INK + '" stroke="' + INK + '" stroke-width="2.3"/>' +
        '<path d="M69 50 Q80 45 88 47 M93 47 Q103 45 112 51" stroke="' + PAPER + '" stroke-width="1.5"/>' +
        '<circle cx="90" cy="69" r="2" fill="' + INK + '" stroke="none"/>' +
        '<path d="M69 75 Q76 71 83 74 M97 74 Q104 71 111 75" stroke="' + INK + '" stroke-width="1.9"/>' +
        eyesBlock(76, 104, 85, { r: 2.8, lashes: true }) +
        '<path d="M90 87 C92 93 91 97 87 98" stroke="' + INK + '" stroke-width="1.7"/>' +
        '<path d="M80 107 Q90 113 100 107" stroke="' + INK + '" stroke-width="2.2"/>' +
      '</g>',
      'Woman in saree with bun',
      390
    );
  }

  // 7. Man with Mustache & Traditional Nehru Vest
  function svgManNehruVest() {
    return wrapSvg(
      // Kurta sleeves & body
      '<path d="M35 258 L41 162 C44 139 64 130 90 130 C116 130 136 139 139 162 L145 258 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.8"/>' +
      // Sleeveless dark Nehru vest
      '<path d="M58 134 L122 134 L126 258 L54 258 Z" fill="' + SHADE_DARK + '" stroke="' + INK + '" stroke-width="2.5"/>' +
      // Mandarin collar + center placket + pocket square
      '<path d="M77 128 L77 142 Q90 148 103 142 L103 128 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.3"/>' +
      '<path d="M90 146 L90 258" stroke="' + PAPER + '" stroke-width="1.6" opacity="0.65"/>' +
      '<circle cx="95" cy="166" r="2.2" fill="' + PAPER + '" stroke="none"/>' +
      '<circle cx="95" cy="188" r="2.2" fill="' + PAPER + '" stroke="none"/>' +
      '<circle cx="95" cy="210" r="2.2" fill="' + PAPER + '" stroke="none"/>' +
      '<path d="M104 166 L118 166 L115 159 L107 161 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="1.5"/>' +
      // Neck
      '<path d="M79 114 L79 133 Q90 138 101 133 L101 114 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.3"/>' +
      // Head
      '<g class="fc-head">' +
        '<path d="M58 80 C51 81 51 98 59 100 M122 80 C129 81 129 98 121 100" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2"/>' +
        '<path d="M59 72 C59 44 121 44 121 72 C121 100 112 121 90 123 C68 121 59 100 59 72 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.6"/>' +
        // Side-parted sharp black hair
        '<path d="M56 80 C54 47 72 34 94 35 C115 36 127 51 124 80 C120 63 111 55 96 54 C84 53 75 59 70 54 C64 62 61 70 56 80 Z" fill="' + INK + '" stroke="' + INK + '" stroke-width="2.3"/>' +
        '<path d="M74 44 Q92 40 111 48" stroke="' + PAPER + '" stroke-width="1.7"/>' +
        // Confident thick eyebrows
        '<path d="M68 74 L84 72 M96 72 L112 74" stroke="' + INK + '" stroke-width="2.7"/>' +
        eyesBlock(76, 104, 84, { r: 2.8 }) +
        // Strong nose + classic mustache + calm smirk
        '<path d="M90 84 L93 95 L87 96" stroke="' + INK + '" stroke-width="1.9"/>' +
        '<path d="M74 104 C79 98 86 98 90 101 C94 98 101 98 106 104 C99 106 94 105 90 103 C86 105 81 106 74 104 Z" fill="' + INK + '" stroke="' + INK + '" stroke-width="1.6"/>' +
        '<path d="M83 111 Q91 114 98 110" stroke="' + INK + '" stroke-width="2"/>' +
      '</g>',
      'Man in Nehru vest'
    );
  }

  // 8. Curious Boy with Messy Fringe, Backpack & Friendly Micro-Wave
  function svgBoyBackpack() {
    return wrapSvg(
      // Backpack behind shoulders
      '<rect x="42" y="154" width="96" height="84" rx="16" fill="' + SHADE_DARK + '" stroke="' + INK + '" stroke-width="2.4"/>' +
      // Casual tee torso
      '<path d="M48 258 L52 172 C55 151 69 144 90 144 C111 144 125 151 128 172 L132 258 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.8"/>' +
      // Backpack straps over shoulders
      '<path d="M62 146 L68 146 L65 258 L56 258 Z" fill="' + SHADE_MID + '" stroke="' + INK + '" stroke-width="2.2"/>' +
      '<path d="M112 146 L118 146 L124 258 L115 258 Z" fill="' + SHADE_MID + '" stroke="' + INK + '" stroke-width="2.2"/>' +
      '<path d="M76 146 Q90 156 104 146" stroke="' + INK + '" stroke-width="2.1"/>' +
      // Neck
      '<path d="M82 132 L82 148 Q90 152 98 148 L98 132 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2"/>' +
      // Head
      '<g class="fc-head">' +
        '<path d="M59 92 C54 93 54 105 60 106 M121 92 C126 93 126 105 120 106" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2"/>' +
        '<circle cx="90" cy="98" r="31" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.6"/>' +
        // Spiky tousled boy hair
        '<path d="M57 94 C54 68 68 52 90 52 C112 52 126 68 123 94 L117 82 L109 86 L101 76 L92 85 L82 75 L73 84 L64 80 Z" fill="' + INK + '" stroke="' + INK + '" stroke-width="2.3"/>' +
        '<path d="M71 64 Q85 58 102 63" stroke="' + PAPER + '" stroke-width="1.6"/>' +
        '<path d="M72 88 Q77 84 82 87 M98 87 Q103 84 108 88" stroke="' + INK + '" stroke-width="1.9"/>' +
        eyesBlock(77, 103, 97, { r: 3.1 }) +
        '<path d="M89 102 Q91 104 89 106" stroke="' + INK + '" stroke-width="1.7"/>' +
        '<path d="M80 112 Q90 119 100 112" stroke="' + INK + '" stroke-width="2.2"/>' +
      '</g>' +
      // Raised small waving hand
      '<g class="fc-hand fc-hand-wave">' +
        '<path d="M128 192 C142 184 150 172 148 158" stroke="' + INK + '" stroke-width="9" fill="none"/>' +
        '<path d="M128 192 C142 184 150 172 148 158" stroke="' + PAPER + '" stroke-width="4.5" fill="none"/>' +
        '<circle cx="148" cy="153" r="8.5" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2"/>' +
        '<path d="M144 147 L143 141 M148 145 L148 139 M152 147 L154 141" stroke="' + INK + '" stroke-width="1.8"/>' +
      '</g>',
      'Child boy with backpack waving'
    );
  }

  // 9. Woman with High Ponytail, Laughing Eyes & Tote Bag Strap
  function svgWomanPonytail() {
    return wrapSvg(
      // Swinging high ponytail behind head
      '<path d="M112 46 C136 42 148 64 140 94 C136 108 130 114 122 108 C126 92 126 74 114 60 Z" fill="' + INK + '" stroke="' + INK + '" stroke-width="2.4"/>' +
      '<path d="M124 58 Q135 72 132 92" stroke="' + PAPER + '" stroke-width="1.5"/>' +
      // Casual tee + canvas tote strap across body
      '<path d="M39 258 L44 164 C47 142 66 133 90 133 C114 133 133 142 136 164 L141 258 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.8"/>' +
      '<path d="M62 136 L72 136 L124 258 L112 258 Z" fill="' + SHADE_MID + '" stroke="' + INK + '" stroke-width="2.2"/>' +
      '<path d="M75 135 Q90 148 105 135" stroke="' + INK + '" stroke-width="2.2"/>' +
      // Neck
      '<path d="M81 118 L81 138 Q90 144 99 138 L99 118 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2"/>' +
      // Head
      '<g class="fc-head">' +
        '<path d="M59 84 C53 85 53 98 59 99 M121 84 C127 85 127 98 121 99" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.1"/>' +
        '<path d="M60 72 C60 45 120 45 120 72 C120 99 109 121 90 122 C71 121 60 99 60 72 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.6"/>' +
        '<path d="M58 80 C57 48 75 37 92 38 C109 39 124 51 122 80 C116 63 102 55 86 58 C73 61 64 68 58 80 Z" fill="' + INK + '" stroke="' + INK + '" stroke-width="2.3"/>' +
        '<path d="M70 49 Q85 43 104 49" stroke="' + PAPER + '" stroke-width="1.6"/>' +
        '<path d="M69 73 Q76 68 83 72 M97 72 Q104 68 111 73" stroke="' + INK + '" stroke-width="2"/>' +
        eyesBlock(76, 104, 84, { happy: true }) +
        '<path d="M90 88 C92 93 91 96 87 97" stroke="' + INK + '" stroke-width="1.7"/>' +
        '<path d="M77 104 Q90 119 103 104 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2"/>' +
      '</g>',
      'Laughing woman with ponytail'
    );
  }

  // 10. Tall Man with Messy Hair, Round Glasses & Hoodie (Back Row)
  function svgManGlassesHoodie() {
    return wrapSvg(
      lowerTrousers(SHADE_DARK, 38, 142) +
      // Hoodie torso with hood collar & drawstrings
      '<path d="M34 258 L40 160 C44 138 62 128 90 128 C118 128 136 138 140 160 L146 258 Z" fill="' + SHADE_LIGHT + '" stroke="' + INK + '" stroke-width="2.8"/>' +
      '<path d="M58 134 C66 154 114 154 122 134 C118 124 106 122 90 124 C74 122 62 124 58 134 Z" fill="' + SHADE_MID + '" stroke="' + INK + '" stroke-width="2.3"/>' +
      '<path d="M81 148 L79 194 M99 148 L101 190" stroke="' + INK + '" stroke-width="2.1"/>' +
      // Neck
      '<path d="M80 114 L80 135 Q90 141 100 135 L100 114 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.3"/>' +
      // Head
      '<g class="fc-head">' +
        '<path d="M58 80 C52 81 52 97 59 98 M122 80 C128 81 128 97 121 98" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.1"/>' +
        '<path d="M59 71 C59 42 121 42 121 71 C121 99 109 121 90 122 C71 121 59 99 59 71 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.6"/>' +
        // Tousled messy hair
        '<path d="M54 78 C49 52 63 32 90 31 C117 32 131 52 126 78 L119 64 L110 70 L100 56 L88 67 L77 56 L66 68 Z" fill="' + INK + '" stroke="' + INK + '" stroke-width="2.3"/>' +
        '<path d="M68 45 Q84 37 104 43" stroke="' + PAPER + '" stroke-width="1.6"/>' +
        '<path d="M68 72 Q76 69 83 72 M97 72 Q104 69 112 72" stroke="' + INK + '" stroke-width="2.1"/>' +
        eyesBlock(76, 104, 84, { r: 2.7, glasses: 'round' }) +
        '<path d="M90 85 L92 96 L87 97" stroke="' + INK + '" stroke-width="1.8"/>' +
        '<path d="M80 106 Q90 112 100 105" stroke="' + INK + '" stroke-width="2.1"/>' +
      '</g>',
      'Man with glasses and hoodie',
      390
    );
  }

  // 11. Woman with Voluminous Curly Bob & Collared Jacket
  function svgWomanCurlyBob() {
    return wrapSvg(
      lowerSkirt(SHADE_DARK) +
      // Voluminous curly hair halo behind face
      '<path d="M44 106 C38 82 44 54 62 42 C76 31 104 31 118 42 C136 54 142 82 136 106 C140 122 132 136 118 136 L62 136 C48 136 40 122 44 106 Z" fill="' + INK + '" stroke="' + INK + '" stroke-width="2.5"/>' +
      '<path d="M55 54 Q66 44 79 45 M102 45 Q116 46 125 58 M48 92 Q47 108 54 118 M132 92 Q133 108 126 118" stroke="' + PAPER + '" stroke-width="1.5"/>' +
      // Collared jacket over light tee
      '<path d="M39 258 L44 166 C47 144 65 134 90 134 C115 134 133 144 136 166 L141 258 Z" fill="' + SHADE_LIGHT + '" stroke="' + INK + '" stroke-width="2.8"/>' +
      '<path d="M74 135 L90 170 L106 135 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.1"/>' +
      '<path d="M74 135 L62 158 L80 166 M106 135 L118 158 L100 166" stroke="' + INK + '" stroke-width="2.2"/>' +
      // Neck
      '<path d="M81 119 L81 139 Q90 144 99 139 L99 119 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2"/>' +
      // Head
      '<g class="fc-head">' +
        '<path d="M61 74 C61 48 119 48 119 74 C119 99 109 120 90 121 C71 120 61 99 61 74 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.6"/>' +
        // Curly bangs fringe
        '<path d="M60 76 C65 62 76 58 84 64 C91 56 102 58 108 65 C114 62 119 67 120 76 C118 52 106 46 90 46 C74 46 62 52 60 76 Z" fill="' + INK + '" stroke="' + INK + '" stroke-width="2"/>' +
        '<path d="M70 76 Q76 72 83 75 M97 75 Q104 72 110 76" stroke="' + INK + '" stroke-width="2"/>' +
        eyesBlock(76, 104, 86, { r: 2.8, lashes: true, glasses: 'rect' }) +
        '<path d="M90 88 C92 94 91 97 87 98" stroke="' + INK + '" stroke-width="1.7"/>' +
        '<path d="M80 107 Q90 114 101 106" stroke="' + INK + '" stroke-width="2.2"/>' +
      '</g>',
      'Woman with curly bob and glasses',
      390
    );
  }

  // 12. Bearded Man with Takeaway Coffee Cup
  function svgManBeardCoffee() {
    return wrapSvg(
      lowerTrousers(SHADE_MID, 40, 140) +
      // Casual overshirt over dark tee
      '<path d="M35 258 L41 162 C44 139 63 130 90 130 C117 130 136 139 139 162 L145 258 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.8"/>' +
      '<path d="M75 132 L105 132 L103 258 L77 258 Z" fill="' + SHADE_DARK + '" stroke="' + INK + '" stroke-width="2.2"/>' +
      '<path d="M75 132 L63 152 L77 160 M105 132 L117 152 L103 160" stroke="' + INK + '" stroke-width="2.2"/>' +
      // Neck
      '<path d="M79 116 L79 136 Q90 142 101 136 L101 116 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.3"/>' +
      // Head + beard
      '<g class="fc-head">' +
        '<path d="M58 80 C51 81 51 97 59 99 M122 80 C129 81 129 97 121 99" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2"/>' +
        '<path d="M59 71 C59 44 121 44 121 71 C121 100 111 122 90 124 C69 122 59 100 59 71 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.6"/>' +
        // Full trimmed beard & mustache
        '<path d="M60 92 C62 114 75 125 90 126 C105 125 118 114 120 92 C115 101 108 104 102 101 C96 98 84 98 78 101 C72 104 65 101 60 92 Z" fill="' + INK + '" stroke="' + INK + '" stroke-width="2.1"/>' +
        // Smile peeking through beard
        '<path d="M81 108 Q90 114 99 108" stroke="' + PAPER + '" stroke-width="2.1"/>' +
        // Parted wavy hair
        '<path d="M56 78 C54 46 72 34 92 34 C112 34 127 49 124 78 C119 61 108 53 94 54 C81 55 68 61 56 78 Z" fill="' + INK + '" stroke="' + INK + '" stroke-width="2.3"/>' +
        '<path d="M72 44 Q90 38 110 47" stroke="' + PAPER + '" stroke-width="1.6"/>' +
        '<path d="M68 74 Q76 70 84 73 M96 73 Q104 70 112 74" stroke="' + INK + '" stroke-width="2.5"/>' +
        eyesBlock(76, 104, 84, { r: 2.7 }) +
        '<path d="M90 85 L92 95 L87 96" stroke="' + INK + '" stroke-width="1.8"/>' +
      '</g>' +
      // Raised coffee cup gently lifting
      '<g class="fc-hand fc-hand-prop">' +
        '<path d="M114 176 L136 176 L132 210 L118 210 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2"/>' +
        '<path d="M112 172 L138 172 L137 177 L113 177 Z" fill="' + SHADE_DARK + '" stroke="' + INK + '" stroke-width="2"/>' +
        '<path d="M116 186 L134 186 L133 198 L117 198 Z" fill="' + SHADE_MID + '" stroke="' + INK + '" stroke-width="1.6"/>' +
        '<ellipse cx="129" cy="194" rx="8" ry="6" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.1"/>' +
      '</g>',
      'Bearded man with coffee cup',
      390
    );
  }

  // 13. Young Woman in Hijab & Modern Tunic
  function svgWomanHijab() {
    return wrapSvg(
      // Modern jacket over tunic
      '<path d="M38 258 L44 166 C47 143 65 133 90 133 C115 133 133 143 136 166 L142 258 Z" fill="' + SHADE_MID + '" stroke="' + INK + '" stroke-width="2.8"/>' +
      '<path d="M76 146 L104 146 L104 258 L76 258 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.1"/>' +
      // Head + graceful draped hijab
      '<g class="fc-head">' +
        // Outer hijab hood & draped chest scarf
        '<path d="M52 146 C46 112 48 64 62 46 C72 34 108 34 118 46 C132 64 134 112 128 146 C116 162 104 168 90 168 C74 168 62 160 52 146 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.7"/>' +
        // Inner face opening
        '<path d="M62 76 C62 52 118 52 118 76 C118 100 107 120 90 121 C73 120 62 100 62 76 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.3"/>' +
        // Scarf fold lines
        '<path d="M56 126 Q78 139 108 134 M58 140 Q88 154 122 140 M117 92 C122 108 122 126 114 142" stroke="' + INK + '" stroke-width="1.6" opacity="0.7"/>' +
        '<path d="M69 75 Q76 71 83 74 M97 74 Q104 71 111 75" stroke="' + INK + '" stroke-width="1.9"/>' +
        eyesBlock(76, 104, 85, { r: 2.8, lashes: true }) +
        '<path d="M90 88 C92 94 91 97 87 98" stroke="' + INK + '" stroke-width="1.7"/>' +
        '<path d="M80 106 Q90 113 100 106" stroke="' + INK + '" stroke-width="2.1"/>' +
      '</g>',
      'Woman in hijab'
    );
  }

  // 14. Woman with Long Side Braid & Kurta Dupatta (Back Row)
  function svgWomanBraidKurta() {
    return wrapSvg(
      lowerKurtaLegs() +
      // Kurta torso
      '<path d="M39 258 L45 164 C48 143 65 133 90 133 C115 133 132 143 135 164 L141 258 Z" fill="' + SHADE_LIGHT + '" stroke="' + INK + '" stroke-width="2.8"/>' +
      // Kurta neckline embroidery + draped dupatta over shoulder
      '<path d="M80 136 L90 156 L100 136" stroke="' + INK + '" stroke-width="2"/>' +
      '<path d="M90 156 L90 176" stroke="' + INK + '" stroke-width="1.8"/>' +
      '<path d="M108 135 L134 152 L124 258 L98 258 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2"/>' +
      '<path d="M114 144 L106 256 M123 150 L116 256" stroke="' + INK + '" stroke-width="1.2" opacity="0.5"/>' +
      // Long dark braid draping over left shoulder
      '<path d="M62 114 C56 130 56 146 62 162 C55 174 56 188 62 200 C57 212 60 224 66 232" stroke="' + INK + '" stroke-width="13" fill="none"/>' +
      '<path d="M58 134 L66 142 M57 152 L65 160 M57 170 L65 178 M58 188 L66 196 M60 206 L67 214" stroke="' + PAPER + '" stroke-width="1.5"/>' +
      // Neck
      '<path d="M81 118 L81 138 Q90 144 99 138 L99 118 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2"/>' +
      // Head
      '<g class="fc-head">' +
        '<path d="M60 72 C60 45 120 45 120 72 C120 99 109 121 90 122 C71 121 60 99 60 72 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.6"/>' +
        '<path d="M57 86 C55 50 72 37 90 38 C108 37 125 50 123 86 C118 65 106 56 90 54 C74 56 62 65 57 86 Z" fill="' + INK + '" stroke="' + INK + '" stroke-width="2.3"/>' +
        '<path d="M69 49 Q80 44 89 46 M94 46 Q104 44 113 50" stroke="' + PAPER + '" stroke-width="1.5"/>' +
        '<path d="M69 75 Q76 72 83 75 M97 75 Q104 72 111 75" stroke="' + INK + '" stroke-width="1.9"/>' +
        eyesBlock(76, 104, 85, { r: 2.8, lashes: true }) +
        '<path d="M90 87 C92 93 91 97 87 98" stroke="' + INK + '" stroke-width="1.7"/>' +
        '<path d="M81 107 Q90 112 99 106" stroke="' + INK + '" stroke-width="2.1"/>' +
      '</g>',
      'Woman with long braid in kurta',
      390
    );
  }

  // 15. Cool Young Guy with Side Fade & Open Jacket
  function svgManFadeJacket() {
    return wrapSvg(
      // Open dark jacket over white crewneck tee
      '<path d="M35 258 L41 162 C44 139 63 130 90 130 C117 130 136 139 139 162 L145 258 Z" fill="' + SHADE_DARK + '" stroke="' + INK + '" stroke-width="2.8"/>' +
      '<path d="M72 132 L108 132 L106 258 L74 258 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.3"/>' +
      '<path d="M74 134 Q90 148 106 134" stroke="' + INK + '" stroke-width="2.2"/>' +
      '<path d="M54 176 L64 176 M116 176 L126 176" stroke="' + PAPER + '" stroke-width="1.6" opacity="0.6"/>' +
      // Neck
      '<path d="M79 115 L79 136 Q90 142 101 136 L101 115 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.3"/>' +
      // Head
      '<g class="fc-head">' +
        '<path d="M58 80 C52 81 52 97 59 99 M122 80 C128 81 128 97 121 99" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2"/>' +
        '<path d="M59 71 C59 43 121 43 121 71 C121 100 110 122 90 123 C70 122 59 100 59 71 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.6"/>' +
        // Sharp side-fade pompadour hair
        '<path d="M59 72 C56 49 69 32 95 33 C114 34 124 47 121 72 C117 57 104 51 88 53 C75 55 64 60 59 72 Z" fill="' + INK + '" stroke="' + INK + '" stroke-width="2.3"/>' +
        '<path d="M74 42 Q94 37 111 45" stroke="' + PAPER + '" stroke-width="1.7"/>' +
        // Playful raised eyebrow
        '<path d="M68 74 Q76 72 83 74 M97 72 Q104 68 112 72" stroke="' + INK + '" stroke-width="2.4"/>' +
        eyesBlock(76, 104, 84, { r: 2.8 }) +
        '<path d="M90 85 L92 96 L87 97" stroke="' + INK + '" stroke-width="1.8"/>' +
        '<path d="M81 107 Q92 113 102 105" stroke="' + INK + '" stroke-width="2.2"/>' +
      '</g>',
      'Young man in open jacket'
    );
  }

  // 16. Elderly Woman with Short Wavy Silver Hair & Knit Cardigan
  function svgElderCardigan() {
    return wrapSvg(
      lowerSkirt(SHADE_LIGHT) +
      // Knit cardigan over collar blouse
      '<path d="M38 258 L44 166 C47 143 66 133 90 133 C114 133 133 143 136 166 L142 258 Z" fill="' + SHADE_MID + '" stroke="' + INK + '" stroke-width="2.8"/>' +
      '<path d="M74 134 L90 174 L106 134 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.1"/>' +
      '<path d="M90 174 L90 258" stroke="' + INK + '" stroke-width="2.1"/>' +
      '<path d="M52 178 L78 178 M102 178 L128 178 M50 202 L78 202 M102 202 L130 202" stroke="' + INK + '" stroke-width="1.3" opacity="0.35"/>' +
      // Neck
      '<path d="M81 118 L81 138 Q90 144 99 138 L99 118 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2"/>' +
      // Head + short wavy silver hair
      '<g class="fc-head">' +
        '<path d="M52 96 C46 72 54 44 90 42 C126 44 134 72 128 96 C126 105 119 109 114 106 L66 106 C61 109 54 105 52 96 Z" fill="' + SHADE_LIGHT + '" stroke="' + INK + '" stroke-width="2.4"/>' +
        '<path d="M60 74 C60 49 120 49 120 74 C120 100 109 121 90 122 C71 121 60 100 60 74 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.6"/>' +
        '<path d="M58 79 C59 54 74 44 92 45 C110 46 122 57 122 79 C114 63 102 58 88 59 C74 60 64 67 58 79 Z" fill="' + SHADE_LIGHT + '" stroke="' + INK + '" stroke-width="2.2"/>' +
        '<path d="M67 55 Q82 49 98 52 M104 54 Q114 58 120 66" stroke="' + INK + '" stroke-width="1.3" opacity="0.55"/>' +
        '<path d="M70 76 Q76 73 83 75 M97 75 Q104 73 110 76" stroke="' + INK + '" stroke-width="1.8"/>' +
        eyesBlock(76, 104, 85, { r: 2.6, happy: true }) +
        '<path d="M90 87 C92 93 91 97 87 98" stroke="' + INK + '" stroke-width="1.7"/>' +
        '<path d="M80 107 Q90 114 100 107" stroke="' + INK + '" stroke-width="2.1"/>' +
      '</g>',
      'Elderly woman in cardigan',
      390
    );
  }

  // 17. Expressive Young Man with Polo Collar & Cheerful Grin (Back Row)
  function svgManPoloCheerful() {
    return wrapSvg(
      lowerTrousers(SHADE_DARK, 40, 140) +
      '<path d="M36 258 L42 162 C45 140 63 130 90 130 C117 130 135 140 138 162 L144 258 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.8"/>' +
      '<path d="M74 132 L85 152 L90 144 L95 152 L106 132" fill="' + SHADE_LIGHT + '" stroke="' + INK + '" stroke-width="2.2"/>' +
      '<path d="M90 144 L90 176" stroke="' + INK + '" stroke-width="2"/>' +
      '<circle cx="90" cy="156" r="1.8" fill="' + INK + '" stroke="none"/>' +
      '<circle cx="90" cy="167" r="1.8" fill="' + INK + '" stroke="none"/>' +
      '<path d="M80 116 L80 136 Q90 142 100 136 L100 116 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.3"/>' +
      '<g class="fc-head">' +
        '<path d="M58 80 C52 81 52 97 59 99 M122 80 C128 81 128 97 121 99" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2"/>' +
        '<path d="M59 72 C59 44 121 44 121 72 C121 100 110 121 90 122 C70 121 59 100 59 72 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.6"/>' +
        '<path d="M57 76 C56 46 74 35 90 36 C106 35 124 46 123 76 C116 61 104 56 90 56 C76 56 64 61 57 76 Z" fill="' + INK + '" stroke="' + INK + '" stroke-width="2.3"/>' +
        '<path d="M72 45 Q90 40 108 45" stroke="' + PAPER + '" stroke-width="1.6"/>' +
        '<path d="M69 74 Q76 70 83 73 M97 73 Q104 70 111 74" stroke="' + INK + '" stroke-width="2.2"/>' +
        eyesBlock(76, 104, 84, { r: 2.8 }) +
        '<path d="M90 86 L92 96 L87 97" stroke="' + INK + '" stroke-width="1.8"/>' +
        '<path d="M77 104 Q90 118 103 104 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2"/>' +
      '</g>',
      'Cheerful man in polo shirt',
      390
    );
  }

  /* --------------------------------------------------------------------------
     Continuous Walking Crowd Engine (50% Behind Portrait / 50% In Front)
     - Back lane (z-index: 1) walks left -> right BEHIND the standing portrait
     - Standing portrait (z-index: 2) stands centered in the middle
     - Front lane (z-index: 3) walks right -> left IN FRONT of the portrait
     - Gentle walking stride bob + individual SVG blink / head / hand idles
     -------------------------------------------------------------------------- */
  // Back crowd uses 180x390 full-standing SVGs at the SAME small head/body scale as front crowd,
  // so heads reach right up to the main character's shoulder height without enlarging characters.
  var BACK_CAST = [
    {
      id: 'man-glasses-hoodie',
      render: svgManGlassesHoodie,
      h: 88, y: -3,
      cls: 'fc-anim-breathe fc-head-tilt fc-blink',
      vars: { '--fc-body-dur': '6.4s', '--fc-head-dur': '8.2s', '--fc-blink-dur': '5.4s', '--fc-delay': '-1.1s', '--fc-blink-delay': '0.8s' },
    },
    {
      id: 'woman-bun-saree',
      render: svgWomanBunSaree,
      h: 84, y: -3,
      cls: 'fc-anim-sway fc-blink-double',
      vars: { '--fc-body-dur': '7.6s', '--fc-blink-dur': '7.4s', '--fc-delay': '-2.4s', '--fc-blink-delay': '1.9s' },
    },
    {
      id: 'elder-grandfather',
      render: svgElderGrandfather,
      h: 86, y: -3,
      cls: 'fc-anim-breathe fc-head-nod fc-blink',
      vars: { '--fc-body-dur': '7.0s', '--fc-head-dur': '8.6s', '--fc-blink-dur': '6.1s', '--fc-delay': '-0.6s', '--fc-blink-delay': '2.4s' },
    },
    {
      id: 'man-headphones',
      render: svgManHeadphones,
      h: 89, y: -3,
      cls: 'fc-anim-breathe fc-head-nod fc-blink',
      vars: { '--fc-body-dur': '5.4s', '--fc-head-dur': '4.8s', '--fc-blink-dur': '4.9s', '--fc-delay': '-1.7s', '--fc-blink-delay': '0.5s' },
    },
    {
      id: 'woman-curly-bob',
      render: svgWomanCurlyBob,
      h: 86, y: -3,
      cls: 'fc-anim-sway fc-head-tilt fc-blink',
      vars: { '--fc-body-dur': '6.8s', '--fc-head-dur': '7.9s', '--fc-blink-dur': '5.7s', '--fc-delay': '-3.1s', '--fc-blink-delay': '1.3s' },
    },
    {
      id: 'man-beard-coffee',
      render: svgManBeardCoffee,
      h: 88, y: -3,
      cls: 'fc-anim-breathe fc-blink',
      vars: { '--fc-body-dur': '6.2s', '--fc-blink-dur': '6.5s', '--fc-delay': '-2.0s', '--fc-blink-delay': '2.8s' },
    },
    {
      id: 'woman-braid-kurta',
      render: svgWomanBraidKurta,
      h: 86, y: -3,
      cls: 'fc-anim-sway fc-head-tilt fc-blink-double',
      vars: { '--fc-body-dur': '7.4s', '--fc-head-dur': '8.8s', '--fc-blink-dur': '8.1s', '--fc-delay': '-0.9s', '--fc-blink-delay': '1.6s' },
    },
    {
      id: 'man-polo-cheerful',
      render: svgManPoloCheerful,
      h: 87, y: -3,
      cls: 'fc-anim-breathe fc-head-tilt fc-blink',
      vars: { '--fc-body-dur': '6.1s', '--fc-head-dur': '7.7s', '--fc-blink-dur': '5.3s', '--fc-delay': '-1.4s', '--fc-blink-delay': '2.2s' },
    },
    {
      id: 'elder-cardigan',
      render: svgElderCardigan,
      h: 85, y: -3,
      cls: 'fc-anim-breathe fc-head-nod',
      vars: { '--fc-body-dur': '7.5s', '--fc-head-dur': '9.1s', '--fc-delay': '-1.9s' },
    },
  ];

  // Front crowd stays at the exact same small head/body scale (180x260 waist-up busts cropped at bottom)
  var FRONT_CAST = [
    {
      id: 'woman-holding-phone',
      render: svgWomanPhone,
      h: 59, y: -10,
      cls: 'fc-anim-breathe fc-head-tilt fc-blink-double',
      vars: { '--fc-body-dur': '5.9s', '--fc-head-dur': '6.8s', '--fc-blink-dur': '7.2s', '--fc-delay': '-0.4s', '--fc-blink-delay': '0.7s' },
    },
    {
      id: 'child-girl-teddy',
      render: svgGirlTeddy,
      h: 45, y: -6,
      child: true,
      cls: 'fc-anim-breathe fc-head-nod fc-blink',
      vars: { '--fc-body-dur': '4.9s', '--fc-head-dur': '6.2s', '--fc-blink-dur': '4.4s', '--fc-delay': '-2.2s', '--fc-blink-delay': '0.9s' },
    },
    {
      id: 'elder-grandmother',
      render: svgElderGrandmother,
      h: 58, y: -10,
      cls: 'fc-anim-breathe fc-head-nod fc-blink',
      vars: { '--fc-body-dur': '7.3s', '--fc-head-dur': '8.9s', '--fc-blink-dur': '5.9s', '--fc-delay': '-1.8s', '--fc-blink-delay': '1.5s' },
    },
    {
      id: 'man-fade-jacket',
      render: svgManFadeJacket,
      h: 59, y: -10,
      cls: 'fc-anim-sway fc-head-tilt fc-blink',
      vars: { '--fc-body-dur': '6.6s', '--fc-head-dur': '7.6s', '--fc-blink-dur': '5.8s', '--fc-delay': '-2.5s', '--fc-blink-delay': '2.1s' },
    },
    {
      id: 'woman-ponytail',
      render: svgWomanPonytail,
      h: 58, y: -10,
      cls: 'fc-anim-sway fc-head-tilt',
      vars: { '--fc-body-dur': '6.7s', '--fc-head-dur': '7.2s', '--fc-delay': '-0.7s' },
    },
    {
      id: 'child-boy-backpack',
      render: svgBoyBackpack,
      h: 46, y: -6,
      child: true,
      cls: 'fc-anim-sway fc-head-tilt fc-blink',
      vars: { '--fc-body-dur': '5.2s', '--fc-head-dur': '6.5s', '--fc-blink-dur': '4.7s', '--fc-delay': '-1.3s', '--fc-blink-delay': '1.2s' },
    },
    {
      id: 'man-nehru-vest',
      render: svgManNehruVest,
      h: 60, y: -11,
      cls: 'fc-anim-breathe fc-blink',
      vars: { '--fc-body-dur': '6.9s', '--fc-blink-dur': '6.3s', '--fc-delay': '-2.8s', '--fc-blink-delay': '2.6s' },
    },
    {
      id: 'woman-hijab',
      render: svgWomanHijab,
      h: 58, y: -10,
      cls: 'fc-anim-breathe fc-head-tilt fc-blink',
      vars: { '--fc-body-dur': '6.5s', '--fc-head-dur': '8.4s', '--fc-blink-dur': '5.5s', '--fc-delay': '-3.4s', '--fc-blink-delay': '0.4s' },
    },
  ];

  var SVG_ASPECT_BACK = 180 / 390;
  var SVG_ASPECT_FRONT = 180 / 260;

  function hash(n) {
    var v = Math.sin(127.1 * n + 311.7) * 43758.5453;
    return v - Math.floor(v);
  }

  function buildWalkerNode(spec, direction, hPct, yPct) {
    var el = document.createElement('div');
    el.className =
      'fc-char ' +
      spec.cls +
      (spec.child ? ' fc-is-child' : '') +
      (direction === -1 ? ' fc-dir-left' : '');
    el.dataset.character = spec.id;
    el.style.setProperty('--fc-h', hPct.toFixed(1) + '%');
    el.style.setProperty('--fc-y', yPct.toFixed(1) + '%');
    if (spec.vars) {
      Object.keys(spec.vars).forEach(function (k) {
        el.style.setProperty(k, spec.vars[k]);
      });
    }
    el.innerHTML = '<div class="fc-flip">' + spec.render() + '</div>';
    return el;
  }

  var CROWD_CACHE_KEY = 'portfolio-crowd-position-v1';
  var MOBILE_BREAKPOINT_MQ = window.matchMedia('(max-width: 680px)');
  var DEFAULT_CROWD_CONFIG = {
    desktopBackY: 0,
    desktopFrontY: 0,
    desktopScale: 100,
    desktopPortraitY: 0,
    mobileBackY: 0,
    mobileFrontY: 0,
    mobileScale: 100,
    mobilePortraitY: 0,
  };

  function clampInt(val, min, max, fallback) {
    var num = typeof val === 'number' ? val : Number(val);
    if (!isFinite(num)) return fallback;
    return Math.max(min, Math.min(max, Math.round(num)));
  }

  function normalizeCrowdConfig(raw) {
    var src = raw && typeof raw === 'object' ? raw : {};
    return {
      desktopBackY: clampInt(src.desktopBackY, -35, 35, 0),
      desktopFrontY: clampInt(src.desktopFrontY, -35, 35, 0),
      desktopScale: clampInt(src.desktopScale, 55, 145, 100),
      desktopPortraitY: clampInt(src.desktopPortraitY, -25, 25, 0),
      mobileBackY: clampInt(src.mobileBackY, -35, 35, 0),
      mobileFrontY: clampInt(src.mobileFrontY, -35, 35, 0),
      mobileScale: clampInt(src.mobileScale, 55, 145, 100),
      mobilePortraitY: clampInt(src.mobilePortraitY, -25, 25, 0),
    };
  }

  function readGlobalCrowdConfig() {
    if (window.__PORTFOLIO_CROWD_POSITION__ && typeof window.__PORTFOLIO_CROWD_POSITION__ === 'object') {
      return normalizeCrowdConfig(window.__PORTFOLIO_CROWD_POSITION__);
    }
    try {
      var raw = localStorage.getItem(CROWD_CACHE_KEY);
      if (raw) {
        return normalizeCrowdConfig(JSON.parse(raw));
      }
    } catch (e) {
      // Ignore storage access errors
    }
    return normalizeCrowdConfig(DEFAULT_CROWD_CONFIG);
  }

  function pickViewportSettings(cfg, forcedMode) {
    var mode = forcedMode || (MOBILE_BREAKPOINT_MQ.matches ? 'mobile' : 'desktop');
    if (mode === 'mobile') {
      return {
        backY: cfg.mobileBackY,
        frontY: cfg.mobileFrontY,
        scale: cfg.mobileScale,
        portraitY: cfg.mobilePortraitY,
      };
    }
    return {
      backY: cfg.desktopBackY,
      frontY: cfg.desktopFrontY,
      scale: cfg.desktopScale,
      portraitY: cfg.desktopPortraitY,
    };
  }

  function normalizeViewportSettings(raw) {
    var src = raw && typeof raw === 'object' ? raw : {};
    return {
      backY: clampInt(src.backY, -35, 35, 0),
      frontY: clampInt(src.frontY, -35, 35, 0),
      scale: clampInt(src.scale, 55, 145, 100),
      portraitY: clampInt(src.portraitY, -25, 25, 0),
    };
  }

  function mountScene(scene, opts) {
    if (!scene) return null;
    opts = opts || {};

    if (scene.__fcController) {
      if (opts.settings) {
        scene.__fcController.update(opts.settings);
      }
      return scene.__fcController;
    }

    var isManual = Boolean(opts.manual || scene.dataset.crowdManual === 'true');
    var activeSettings = isManual
      ? normalizeViewportSettings(opts.settings)
      : pickViewportSettings(readGlobalCrowdConfig());

    var standingPortrait = scene.querySelector('.footer-crowd-portrait');

    var stage = document.createElement('div');
    stage.className = 'fc-stage';

    var backLayer = document.createElement('div');
    backLayer.className = 'fc-row fc-row-back';
    backLayer.setAttribute('aria-hidden', 'true');

    var frontLayer = document.createElement('div');
    frontLayer.className = 'fc-row fc-row-front';
    frontLayer.setAttribute('aria-hidden', 'true');

    // Exact 3-plane sandwich: back crowd (z:1) -> standing portrait (z:2) -> front crowd (z:3)
    stage.appendChild(backLayer);
    if (standingPortrait) {
      stage.appendChild(standingPortrait);
    }
    stage.appendChild(frontLayer);
    scene.appendChild(stage);

    var paused = false;
    var reduced = reduceMQ.matches;
    var inView = true;
    var destroyed = false;
    var width = 0;
    var height = 0;
    var maxW = 0;
    var spanX = 0;
    var clock = 0;
    var lastTs = 0;
    var rafId = 0;
    var walkers = [];

    function applySettingsInPlace() {
      var scaleMul = activeSettings.scale / 100;
      if (standingPortrait) {
        standingPortrait.style.setProperty('--fc-portrait-y', activeSettings.portraitY + '%');
      }
      stage.style.setProperty('--fc-portrait-y', activeSettings.portraitY + '%');

      if (!walkers.length || !height) return;

      var largest = Math.max(24, height * 0.58 * scaleMul * SVG_ASPECT_FRONT);
      for (var i = 0; i < walkers.length; i++) {
        var p = walkers[i];
        var hPct = p.baseH * scaleMul;
        var yPct = p.baseY + (p.lane === 'back' ? activeSettings.backY : activeSettings.frontY);
        p.el.style.setProperty('--fc-h', hPct.toFixed(1) + '%');
        p.el.style.setProperty('--fc-y', yPct.toFixed(1) + '%');
        p.w = (hPct / 100) * height * p.aspect;
        if (p.w > largest) largest = p.w;
      }
      maxW = largest;
      spanX = width + maxW * 1.4;
      renderFrame();
    }

    function buildWalkers() {
      if (destroyed) return;
      var cw = stage.clientWidth;
      var ch = stage.clientHeight;
      if (!cw || !ch) return;
      if (Math.abs(cw - width) < 4 && Math.abs(ch - height) < 4 && walkers.length) {
        applySettingsInPlace();
        return;
      }

      width = cw;
      height = ch;

      // Exact 50/50 traffic split: half walking behind the portrait, half walking in front
      var approxCharW = ch * 0.58 * SVG_ASPECT_FRONT;
      var laneCount = Math.max(7, Math.min(16, Math.round((cw / approxCharW) * 1.15)));
      var scaleMul = activeSettings.scale / 100;

      backLayer.textContent = '';
      frontLayer.textContent = '';
      walkers = [];

      var i, spec, baseH, baseY, hPct, yPct, hPx, wPx, speed, phase, el;

      // Back 50%: moves left -> right (+1) behind the standing portrait (small scale, standing up to shoulder height)
      for (i = 0; i < laneCount; i++) {
        spec = BACK_CAST[i % BACK_CAST.length];
        baseH = spec.h + (hash(i * 13 + 3) - 0.5) * 3.0;
        baseY = spec.y + (hash(i * 19 + 7) - 0.5) * 1.5;
        hPct = baseH * scaleMul;
        yPct = baseY + activeSettings.backY;
        hPx = (hPct / 100) * ch;
        wPx = hPx * SVG_ASPECT_BACK;
        speed = 0.68 * (0.9 + 0.2 * hash(i * 29 + 11));
        phase = (i + 0.42 * hash(i * 41 + 5)) / laneCount;
        el = buildWalkerNode(spec, 1, hPct, yPct);
        backLayer.appendChild(el);
        walkers.push({
          el: el,
          lane: 'back',
          baseH: baseH,
          baseY: baseY,
          aspect: SVG_ASPECT_BACK,
          w: wPx,
          speed: speed,
          phase: phase,
          direction: 1,
          bobAmp: 3.0 * Math.min(1.15, ch / 340),
        });
      }

      // Front 50%: moves right -> left (-1) in front of the standing portrait (same small scale)
      for (i = 0; i < laneCount; i++) {
        spec = FRONT_CAST[i % FRONT_CAST.length];
        baseH = spec.h + (hash(i * 17 + 23) - 0.5) * 2.5;
        baseY = spec.y + (hash(i * 31 + 9) - 0.5) * 1.8;
        hPct = baseH * scaleMul;
        yPct = baseY + activeSettings.frontY;
        hPx = (hPct / 100) * ch;
        wPx = hPx * SVG_ASPECT_FRONT;
        speed = 1.02 * (0.9 + 0.2 * hash(i * 37 + 19));
        phase = (i + 0.38 * hash(i * 47 + 13)) / laneCount;
        el = buildWalkerNode(spec, -1, hPct, yPct);
        frontLayer.appendChild(el);
        walkers.push({
          el: el,
          lane: 'front',
          baseH: baseH,
          baseY: baseY,
          aspect: SVG_ASPECT_FRONT,
          w: wPx,
          speed: speed,
          phase: phase,
          direction: -1,
          bobAmp: (spec.child ? 3.2 : 3.8) * Math.min(1.15, ch / 340),
        });
      }

      if (standingPortrait) {
        standingPortrait.style.setProperty('--fc-portrait-y', activeSettings.portraitY + '%');
      }
      stage.style.setProperty('--fc-portrait-y', activeSettings.portraitY + '%');

      maxW = walkers.reduce(function (m, p) {
        return Math.max(m, p.w);
      }, approxCharW * scaleMul);
      spanX = cw + maxW * 1.4;
      renderFrame();
    }

    function renderFrame() {
      var pad = maxW * 0.7;
      for (var i = 0; i < walkers.length; i++) {
        var p = walkers[i];
        var t = p.phase + (clock * p.speed) / 10;
        var frac = t - Math.floor(t);
        var centerX = (p.direction === 1 ? frac : 1 - frac) * spanX - pad;
        var drawX = centerX - p.w * 0.5;
        var bob = reduced
          ? 0
          : (1 - Math.cos((clock * p.speed + 10 * p.phase) * Math.PI * 4)) * p.bobAmp;
        p.el.style.transform =
          'translate3d(' + drawX.toFixed(1) + 'px,' + (-bob).toFixed(1) + 'px,0)';
      }
    }

    function tick(now) {
      if (destroyed || !scene.isConnected) {
        cancelAnimationFrame(rafId);
        rafId = 0;
        return;
      }
      if (lastTs) {
        clock += Math.min((now - lastTs) / 1000, 0.05);
      }
      lastTs = now;
      renderFrame();
      rafId = requestAnimationFrame(tick);
    }

    function syncState() {
      if (destroyed) return;
      reduced = reduceMQ.matches;
      var active = inView && !document.hidden && !paused && !reduced && scene.isConnected;

      if (scene.tagName === 'BUTTON') {
        scene.disabled = reduced;
      }
      scene.dataset.ready = 'true';
      scene.dataset.paused = String(paused || reduced);
      scene.dataset.inView = String(inView && !document.hidden);
      if (!isManual) {
        scene.setAttribute('aria-pressed', String(paused || reduced));
        scene.setAttribute(
          'aria-label',
          paused
            ? 'Illustrated cartoon crowd. Resume crowd animation'
            : 'Illustrated cartoon crowd. Pause crowd animation'
        );
      }

      cancelAnimationFrame(rafId);
      rafId = 0;
      lastTs = 0;
      if (walkers.length) renderFrame();
      if (active) {
        rafId = requestAnimationFrame(tick);
      }
    }

    function onSceneClick() {
      if (reduceMQ.matches || isManual) return;
      paused = !paused;
      syncState();
    }

    function onGlobalConfigChanged(ev) {
      if (destroyed || isManual) return;
      var cfg = ev && ev.detail ? normalizeCrowdConfig(ev.detail) : readGlobalCrowdConfig();
      activeSettings = pickViewportSettings(cfg);
      applySettingsInPlace();
    }

    function onBreakpointChange() {
      if (destroyed || isManual) return;
      activeSettings = pickViewportSettings(readGlobalCrowdConfig());
      applySettingsInPlace();
    }

    function onResizeFallback() {
      if (destroyed) return;
      if (!isManual) {
        activeSettings = pickViewportSettings(readGlobalCrowdConfig());
      }
      buildWalkers();
      syncState();
    }

    if (!isManual) {
      scene.addEventListener('click', onSceneClick);
      window.addEventListener('portfolio:crowd-position-changed', onGlobalConfigChanged);
      if (MOBILE_BREAKPOINT_MQ.addEventListener) {
        MOBILE_BREAKPOINT_MQ.addEventListener('change', onBreakpointChange);
      }
    }

    var io = null;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(
        function (entries) {
          inView = Boolean(entries[0] && entries[0].isIntersecting);
          syncState();
        },
        { rootMargin: '120px' }
      );
      io.observe(scene);
    }

    var ro = null;
    if ('ResizeObserver' in window) {
      ro = new ResizeObserver(function () {
        if (!isManual) {
          activeSettings = pickViewportSettings(readGlobalCrowdConfig());
        }
        buildWalkers();
        syncState();
      });
      ro.observe(stage);
    } else {
      window.addEventListener('resize', onResizeFallback);
    }

    document.addEventListener('visibilitychange', syncState);
    if (reduceMQ.addEventListener) {
      reduceMQ.addEventListener('change', syncState);
    }

    buildWalkers();
    syncState();

    var controller = {
      update: function (nextSettings) {
        if (destroyed) return;
        activeSettings = normalizeViewportSettings(nextSettings);
        applySettingsInPlace();
      },
      refreshLayout: function () {
        if (destroyed) return;
        width = 0;
        height = 0;
        buildWalkers();
        syncState();
      },
      destroy: function () {
        if (destroyed) return;
        destroyed = true;
        cancelAnimationFrame(rafId);
        rafId = 0;
        if (io) io.disconnect();
        if (ro) ro.disconnect();
        window.removeEventListener('resize', onResizeFallback);
        window.removeEventListener('portfolio:crowd-position-changed', onGlobalConfigChanged);
        if (MOBILE_BREAKPOINT_MQ.removeEventListener) {
          MOBILE_BREAKPOINT_MQ.removeEventListener('change', onBreakpointChange);
        }
        document.removeEventListener('visibilitychange', syncState);
        if (reduceMQ.removeEventListener) {
          reduceMQ.removeEventListener('change', syncState);
        }
        scene.removeEventListener('click', onSceneClick);
        delete scene.__fcController;
      },
    };

    scene.__fcController = controller;
    return controller;
  }

  function mountFooterCrowd() {
    var scenes = document.querySelectorAll('.footer-crowd-scene');
    if (!scenes.length) return;

    scenes.forEach(function (scene) {
      if (scene.dataset.crowdManual === 'true') return;
      mountScene(scene, { manual: false });
    });
  }

  window.__PORTFOLIO_CROWD_API__ = {
    mountScene: mountScene,
    updateScene: function (scene, settings) {
      if (scene && scene.__fcController) {
        scene.__fcController.update(settings);
      }
    },
    refreshScene: function (scene) {
      if (scene && scene.__fcController) {
        scene.__fcController.refreshLayout();
      }
    },
    destroyScene: function (scene) {
      if (scene && scene.__fcController) {
        scene.__fcController.destroy();
      }
    },
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountFooterCrowd, { once: true });
  } else {
    mountFooterCrowd();
  }
})();
