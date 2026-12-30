# 3DOptix for Claude

Design, simulate and analyse optical systems with Claude, on the 3DOptix cloud platform.

This plugin brings the 3DOptix server, which gives Claude the tools, and skills that teach Claude to use them well. Claude can
build optical setups, place lenses, sources and detectors, run GPU ray-trace simulations, analyse the results and optimise
lenses.

## Connect your account

You need a 3DOptix account. New sign-ups on the 3DOptix website get a fully functional trial; continued use needs a
subscription. You sign in through the browser, so there is no key to paste.

- **Claude Code:** run `/mcp`, select **3doptix** and sign in.
- **Claude on the web and in the desktop app:** go to **Customize → Plugins**, open the 3DOptix plugin and connect 3DOptix
  under **Connectors**. On Team and Enterprise plans, an owner adds the connector for the organization first.

Then ask Claude to list your 3DOptix setups, to check that the right account is connected.

## Your data

Your designs, the files you upload and the simulations run in the 3DOptix cloud, in your own account. Setups made through this
plugin are not listed publicly, but anyone who has the link to one can view it. Claude can switch link sharing off for you.

## What's included

| Skill | What it covers |
|---|---|
| 3doptix-design | Building a new setup from a specification: feasibility, layout approval, placement, sources, detectors, first ray trace. Optional guided mode for users who are new to optics |
| 3doptix-edit-and-troubleshoot | Inspecting, editing and debugging an existing setup; surface scattering; troubleshooting missing rays |
| 3doptix-analysis | Simulation, spot and irradiance, phase and spectral analyses; PSF, MTF, wavefront and distortion of imaging lenses; ray tables and CSV export |
| 3doptix-optimize | The built-in optimizer for imaging lenses; structured one-variable-at-a-time optimisation for every other layout |
| 3doptix-import | Zemax and CODE V lens files, 3DOptix setup files, STEP parts, published lens prescriptions, images for screen sources, starter templates |
| 3doptix-catalog-and-mounts | Core conventions; searching the optics and optomechanics catalogs; mounting optics; custom lenses, mirrors, gratings and apertures |
| 3doptix-connect | Connecting and checking the 3DOptix server; helps when sign-in fails |

The skills share the reference files in the folder named shared.

## Try it

- Build a 2-lens beam expander for a 5 mm 632 nm beam, 3× magnification, then run a spot diagram on the output.
- Import my Zemax file into 3DOptix and tell me where the aberrations are worst.

## Support

For questions about the product, your account or these skills, use the contact page of the 3DOptix website. The privacy policy is
there too.

## Licence

MIT, see the file LICENSE.

Zemax, OpticStudio, CODE V and other product names are trademarks of their respective owners.
