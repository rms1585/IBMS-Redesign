import { alpha } from '@mui/material/styles';

// The canvas cannot read theme tokens itself, so they are handed to it here. One job per colour: blue and green say
// whose truck it is (foreign, local); amber and red say it needs attention, always as an outline.
export default function mapColours({ palette }) {
  const { grey, common, background, text, info, primary, warning, error, mode } = palette;
  const light = mode === 'light';
  const ink = text.primary;
  return {
    light,
    ground: light ? grey[200] : background.default,
    foreignSide: light ? grey[300] : background.paper,
    port: light ? grey[50] : background.paper,
    line: grey[500],
    road: light ? grey[300] : background.neutral,
    roadMark: light ? common.white : grey[600],
    roadOnPicture: alpha(light ? common.white : grey[900], 0.3),
    zone: light ? common.white : background.neutral,
    zoneOnPicture: alpha(light ? common.white : grey[900], light ? 0.74 : 0.45),
    zoneEdge: alpha(light ? grey[700] : common.white, light ? 0.7 : 0.4),
    space: alpha(light ? grey[700] : common.white, 0.16),
    roof: light ? [common.white, grey[300]] : [grey[500], grey[600]],
    roofEdge: grey[700],
    roofText: light ? grey[800] : common.white,
    roofTrack: alpha(light ? grey[700] : common.black, 0.3),
    roofFill: light ? grey[800] : common.white,
    shadow: alpha(common.black, 0.3),
    gate: ink,
    pad: light ? common.white : grey[400],
    veil: light ? null : alpha(grey[900], 0.6),
    surround: alpha(light ? grey[200] : grey[900], 0.55),
    land: background.paper,
    foreign: info.main,
    local: primary.main,
    truckEdge: light ? common.white : grey[900],
    cab: alpha(light ? common.white : grey[900], 0.38),
    over: warning.main,
    blocked: error.main,
    status: { moving: ink, handling: grey[600], waiting: grey[400], over: warning.main, blocked: error.main },
    pill: alpha(background.paper, 0.96),
    pillFaint: alpha(background.paper, 0.84),
    pillEdge: light ? grey[400] : grey[600],
    pillDash: grey[600],
    ink,
    inkSoft: text.secondary,
    halo: alpha(background.paper, 0.92),
    onInk: background.paper,
    onOver: warning.contrastText,
    onBlocked: common.white,
  };
}
