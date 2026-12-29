// Visitor-facing English lives here, including the example inscription.
export const text = {
  brand:'StoneLight', title:'StoneLight · Read worn inscriptions', guide:'How to film',
  intro:'Read worn inscriptions with a flashlight and a 20-second video.',
  film:'Film a stone', open:'Open video', sample:'Simulated example', return:'Use example',
  light:'Move the light', drag:'Drag over the stone or use the arrow keys.',
  directions:'Light direction', tilt:'Light height', strength:'Relief', level:'Strength',
  relight:'Relight', shape:'Shape only', original:'Original', view:'View',
  save:'Save picture', saved:'Picture saved as PNG.', savingFailed:'Could not save a picture. Try again.',
  saveFormat:'PNG', neutral:'First frame', daylight:'Daylight', cancel:'Cancel', close:'Close', ready:'Start 20 seconds',
  originalHint:'Showing the first picture. Choose Relight to move the light.',
  dayHint:'Simulated daylight. Choose Relight to move the light.',
  upload:'Reading video', local:'Video stays on this device.',
  privacy:'Only site files come from the host. Your camera and video stay in this tab. Reloading clears them.',
  repo:'GitHub', loadout:'More tools', yours:'Your stone', frames:'40 frames',
  positions:['Top','Right','Bottom','Left'], finish:'Reconstructing the surface…',
  recording:'Keep the phone still. Move the flashlight clockwise, one quarter turn every five seconds.',
  camera:'Set up the camera', permission:'Waiting for camera permission…', prompt:'Start with the flashlight above the stone, pointed across it.',
  guideTitle:'One slow circle',
  guideIntro:'In shade or at dusk, use a separate flashlight. A lamp beside the phone will flatten the shadows.',
  steps:[
    ['Steady the phone','Prop it up facing the stone. Fill the frame with the writing. Keep the phone still.'],
    ['Start at the top','Aim the beam across the surface at a low angle. Keep the light itself outside the picture.'],
    ['Move clockwise','Make one full circle in 20 seconds. Pass the right edge at 5 s, the bottom at 10 s and the left at 15 s. Keep the beam on the writing.']
  ],
  formats:'Already filmed a circle? Open a video your browser plays, 1–120 seconds and up to 256 MiB.',
  note:'Shape only reduces stains. Shadows and movement can create false marks.',
  errors:{
    decode:'Choose a playable video, such as MP4 or WebM. This file could not be read.',
    size:'This video is over 256 MiB. Trim it to one slow circle.',
    length:'Choose a video between 1 second and 2 minutes long.',
    dimensions:'Choose a larger video in landscape or portrait orientation.',
    process:'Could not combine the frames. Try a smaller video.',
    flat:'Too little change in the light. Film again with a moving flashlight.',
    interrupted:'Recording stopped. Keep the tab open and the camera steady for 20 seconds.',
    secure:'Camera access needs HTTPS or localhost. You can still open a video.',
    denied:'Camera permission was denied. Allow the camera in your browser or open a video.',
    camera:'Could not open a camera. Check that it is available, or open a video.'
  },
  inscription:['LUX','IN TENEBRIS','LUCET'],
  missing:'This page is missing.', home:'Open StoneLight'
}
