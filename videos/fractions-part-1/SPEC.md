# SPEC: Riya's two chocolates (storyline A)

GOAL:    a Class 5 child ends sure that "one half or one third, which is bigger?" depends on the whole,
         and says the rule: compare fractions only when the wholes are the same.
OUTPUT:  HyperFrames, 1920 x 1080, 30 fps, one continuous shot over a kitchen table seen from above.
TIME:    37.5 s x 30 = 1125 frames. Narrated: Almo's voice is the clock (7 lines, 29 s of speech;
         the free Piper "kristin" voice now, the Dora-style voice once the daily job records these lines).
LOOK:    ground: a warm wooden tabletop, #c98f5a with planks every 216 px (#b67c49 seams, 2 px) and
         wood grain lines at 6% contrast; no vignette, no grain filter.
         ink: AlmaEd plum #9e2259 on white tags; accent: the logo gold #f6c667, only on the final rule
         card and the "aha" sparkle. Display face Nunito 900, 64 px tags, 56 px speech bubble,
         60 px rule card; tracking -1%.
         medium: milk chocolate #5b2e17 squares, 90 px each, a 4 px groove #3d1d0e between squares,
         a 6 px top highlight rgba(255,255,255,0.12), contact shadow 0 14 px 24 px rgba(0,0,0,0.35);
         a lifted piece's shadow grows to 0 34 px 40 px rgba(0,0,0,0.30).
OBJECTS: a big bar (6 x 2 squares) and a small bar (2 x 2) at the start; then two equal bars (6 x 2);
         Riya's brother as a speech bubble from the top-left edge (he is off camera);
         Almo the snow leopard (the site's own drawing) standing at the right edge, 560 px tall.
MOTION:  enter: power3.out 0.5 s; cut: the bar splits along its grooves, the pieces part by 24 px
         with back.out(2) over 0.35 s (a snap); lift: 0.4 s power2.out up 50 px; slide: 0.8 s
         power2.inOut; Almo bobs 6 px at 3 Hz while he speaks, changes pose with a 0.15 s crossfade.
SHOTS:   0.0-6.8   the big bar thuds in, the small one slides in, the brother's bubble pops:
                   "Half is ALWAYS bigger!"; Almo waves in: "...Let us check!"
         6.8-12.2  the big bar cuts into 3 equal pieces on "three equal parts"; one lifts on "one third",
                   tagged 1/3.
         12.2-17.4 the small bar cuts into 2 on "two equal parts"; one lifts on "one half", tagged 1/2.
         17.4-22.6 the two lifted pieces slide together to the front: the third is plainly bigger;
                   bubble: "Wait, what?!"; Almo thinks, then cheers on "bigger".
         22.6-31.4 the table clears to the left; two equal bars slide in on "two bars of the same size";
                   one cuts into halves, the other into thirds; a half and a third lift and meet:
                   now the half is bigger; bubble: "Oh! Same size!"
         31.4-37.5 the rule lands at the top on a gold chocolate-wrapper card, above the half and the third: "Compare fractions only when the
                   wholes are the same." Almo cheers; hold to the end.
BANNED:  the defaults in references/spec.md; text that moves while it is read; bars that change size
         by scaling (only the equal bars are a new pair); any fraction tag before its piece exists.
QA:      3.0 (bubble + both bars), 10.9 (1/3 lifted), 16.2 (1/2 lifted), 20.0 (third beside half,
         third bigger), 29.8 (half beside third, half bigger), 35.0 (rule card readable).
