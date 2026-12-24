import{$ as e,C as t,Ct as n,D as r,Et as i,G as a,I as o,J as s,K as c,L as l,N as u,P as d,Q as f,R as p,St as m,T as h,Tt as g,V as ee,W as _,Z as v,_t as y,a as b,b as x,bt as S,c as C,ct as w,dt as T,et as te,f as ne,h as re,i as ie,j as ae,k as oe,l as se,m as ce,n as le,nt as ue,ot as de,pt as et,q as tt,r as nt,rt,s as it,st as at,t as ot,tt as st,ut as ct,v as lt,w as ut,wt as dt,x as E}from"./broadleaf--Ogk42-x.js";var D=512,O=new dt;function en(e,t){let n=e.value;Object.defineProperty(e,"value",{get:()=>n,set:e=>{i(t),n=e}})}var tn=class n extends s{constructor(){let r=n.SkyShader,i=new T({name:r.name,uniforms:S.clone(r.uniforms),vertexShader:r.vertexShader,fragmentShader:r.fragmentShader,side:1,depthWrite:!1});super(new E(1,1,1),i),en(i.uniforms.turbidity,`Sky: "turbidity" has been deprecated. Multiply "mieCoefficient" by turbidity / 2 instead.`),this.isSky=!0,this._noiseTarget=new g(D,D,{type:l,format:de,depthBuffer:!1,generateMipmaps:!0,minFilter:a,magFilter:_,wrapS:at,wrapT:at});let o=new t;o.setAttribute(`position`,new u([-1,3,0,-1,-1,0,3,-1,0],3)),o.setAttribute(`uv`,new u([0,2,0,0,2,0],2)),this._noiseMesh=new s(o,new T({name:k.name,vertexShader:k.vertexShader,fragmentShader:k.fragmentShader,depthTest:!1,depthWrite:!1})),this._noiseMesh.frustumCulled=!1;let c=new e(-1,1,1,-1,0,1),d=this._noiseTarget,f=this._noiseMesh,p=!0;i.uniforms.noiseMap.value=d.texture,i.onBeforeRender=function(e,t,n){p===!0&&(p=!1,m(e,n)),e.getCurrentViewport(O),i.uniforms.pixelAngle.value=2/(n.projectionMatrix.elements[5]*O.w),i.uniforms.cameraDirection.value.setFromMatrixColumn(n.matrixWorld,2).negate()};function m(e,t){let n=e.getRenderTarget(),r=e.getActiveCubeFace(),i=e.getActiveMipmapLevel(),a=e.xr.enabled,o=e.shadowMap.autoUpdate;e.xr.enabled=!1,e.shadowMap.autoUpdate=!1,e.setRenderTarget(d),e.render(f,c),e.xr.enabled=a,e.shadowMap.autoUpdate=o,e.setRenderTarget(n,r,i);let s=t.viewport;s!==void 0&&e.state.viewport(s)}}dispose(){super.dispose(),this.geometry.dispose(),this.material.dispose(),this._noiseTarget.dispose(),this._noiseMesh.geometry.dispose(),this._noiseMesh.material.dispose()}},k={name:`SkyNoiseShader`,vertexShader:`
		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = vec4( position.xy, 0.0, 1.0 );

		}`,fragmentShader:`
		varying vec2 vUv;

		const float NOISE_CELLS = 32.0;

		// gradient at a lattice corner, wrapped so the texture tiles; sinless hash so every GPU produces the same clouds
		vec2 gradient( vec2 i ) {
			vec3 p = fract( mod( i, NOISE_CELLS ).xyx * vec3( 0.1031, 0.1030, 0.0973 ) );
			p += dot( p, p.yzx + 33.33 );
			return fract( ( p.xx + p.yz ) * p.zy ) * 2.0 - 1.0;
		}

		// 2D gradient noise: isotropic lobes like Perlin at value-noise cost
		float noise( vec2 p ) {
			vec2 i = floor( p );
			vec2 f = fract( p );
			vec2 u = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 ); // quintic fade
			float a = dot( gradient( i ), f );
			float b = dot( gradient( i + vec2( 1.0, 0.0 ) ), f - vec2( 1.0, 0.0 ) );
			float c = dot( gradient( i + vec2( 0.0, 1.0 ) ), f - vec2( 0.0, 1.0 ) );
			float d = dot( gradient( i + vec2( 1.0, 1.0 ) ), f - vec2( 1.0, 1.0 ) );
			return mix( mix( a, b, u.x ), mix( c, d, u.x ), u.y ) * 1.6; // ~[-1,1]
		}

		void main() {

			gl_FragColor = vec4( noise( vUv * NOISE_CELLS ), 0.0, 0.0, 1.0 );

		}`};tn.SkyShader={name:`SkyShader`,uniforms:{turbidity:{value:2},rayleigh:{value:1},mieCoefficient:{value:.005},mieDirectionalG:{value:.8},mieDirectionalGSpread:{value:0},mieColor:{value:new h(.451084,.681483,1)},mieAlbedo:{value:new h(1,1,1)},absorptionScale:{value:1},absorptionColor:{value:new h(.3125,1,.04375)},sunPosition:{value:new n},sunSize:{value:1},cloudScale:{value:2e-4},cloudSpeed:{value:2e-5},cloudCoverage:{value:.4},cloudDensity:{value:.4},cloudElevation:{value:.5},showSunDisc:{value:1},time:{value:0},noiseMap:{value:null},pixelAngle:{value:.001},cameraDirection:{value:new n(0,0,-1)}},vertexShader:`
		uniform vec3 sunPosition;
		uniform float rayleigh;
		uniform float turbidity;
		uniform float mieCoefficient;
		uniform vec3 mieColor;
		uniform vec3 mieAlbedo;
		uniform float absorptionScale;
		uniform vec3 absorptionColor;

		varying vec3 vWorldPosition;
		varying vec3 vSunDirection;
		varying vec3 vBetaR;
		varying vec3 vBetaM;
		varying vec3 vBetaMExt;
		varying vec3 vSunE;
		varying vec3 vSunFex;

		// constants for atmospheric scattering
		const float pi = 3.141592653589793238462643383279502884197169;

		// wavelength of used primaries, according to preetham
		const vec3 lambda = vec3( 680E-9, 550E-9, 450E-9 );
		// this pre-calculation replaces older TotalRayleigh(vec3 lambda) function:
		// (8.0 * pow(pi, 3.0) * pow(pow(n, 2.0) - 1.0, 2.0) * (6.0 + 3.0 * pn)) / (3.0 * N * pow(lambda, vec3(4.0)) * (6.0 - 7.0 * pn))
		const vec3 totalRayleigh = vec3( 5.804542996261093E-6, 1.3562911419845635E-5, 3.0265902468824876E-5 );

		// mie stuff
		// K coefficient for the primaries
		const float v = 4.0;
		const vec3 K = vec3( 0.686, 0.678, 0.666 );
		// MieConst = pi * pow( ( 2.0 * pi ) / lambda, vec3( v - 2.0 ) ) * K
		const float MieConst = 4.0790479543861094E14;

		// earth shadow hack
		// cutoffAngle = pi / 1.95;
		const float cutoffAngle = 1.6110731556870734;
		const float steepness = 1.5;
		const float EE = 1000.0;
		const float ozoneExtinction = 0.016;

		float sunIntensity( float zenithAngleCos ) {
			zenithAngleCos = clamp( zenithAngleCos, -1.0, 1.0 );
			return EE * max( 0.0, 1.0 - exp( -( ( cutoffAngle - acos( zenithAngleCos ) ) / steepness ) ) );
		}

		float totalMie( float T ) {
			float c = ( 0.2 * T ) * 10E-18;
			return 0.434 * c * MieConst;
		}

		void main() {

			vec4 worldPosition = modelMatrix * vec4( position, 1.0 );
			vWorldPosition = worldPosition.xyz;

			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

			#ifdef USE_REVERSED_DEPTH_BUFFER

				gl_Position.z = 0.0; // set z to camera.far

			#else

				gl_Position.z = gl_Position.w; // set z to camera.far

			#endif

			vSunDirection = normalize( sunPosition );

			// stratospheric ozone (Chappuis band) absorption along incoming sun path
			float sunCos = max( 0.0, vSunDirection.y );
			float sunOzoneAirMass = 1.0 / sqrt( sunCos * sunCos + 0.004 );
			vSunE = sunIntensity( vSunDirection.y ) * exp( -( absorptionScale * ozoneExtinction ) * absorptionColor * sunOzoneAirMass );

			float sunfade = 1.0 - clamp( 1.0 - exp( vSunDirection.y ), 0.0, 1.0 );

			float rayleighCoefficient = max( 0.0, rayleigh - ( 1.0 - sunfade ) );

			// extinction (absorption + out scattering)
			// rayleigh coefficients
			vBetaR = totalRayleigh * rayleighCoefficient;

			// mie coefficients, the aerosols scatter mieAlbedo of the light they extinguish
			vBetaMExt = totalMie( turbidity ) * mieCoefficient * mieColor;
			vBetaM = vBetaMExt * mieAlbedo;

			// sun-path transmittance through lower troposphere to cloud altitude (~2km)
			float sunCloudCos = max( 0.0, vSunDirection.y + 0.03 );
			float sunCloudAirMass = 2.0 / ( sunCloudCos + sqrt( sunCloudCos * sunCloudCos + 0.012 ) );
			vSunFex = exp( -( ( vBetaR * 4600.0 + vBetaMExt * 190.0 ) * sunCloudAirMass ) );

		}`,fragmentShader:`
		varying vec3 vWorldPosition;
		varying vec3 vSunDirection;
		varying vec3 vBetaR;
		varying vec3 vBetaM;
		varying vec3 vBetaMExt;
		varying vec3 vSunE;
		varying vec3 vSunFex;

		uniform float mieDirectionalG;
		uniform float mieDirectionalGSpread;
		uniform float sunSize;
		uniform float cloudScale;
		uniform float cloudSpeed;
		uniform float cloudCoverage;
		uniform float cloudDensity;
		uniform float cloudElevation;
		uniform float showSunDisc;
		uniform float time;
		uniform sampler2D noiseMap;
		uniform float pixelAngle;
		uniform vec3 cameraDirection;

		const float NOISE_SIZE = ${D}.0;
		const float NOISE_CELLS = 32.0;
		const float OCTAVE_LEVEL = 1.0566; // log2( 2.08 ), the mipmap step between noise octaves

		// gradient noise baked into a tiling texture; level picks the mipmap that fits the pixel footprint
		float noise( vec2 p, float level ) {
			return textureLod( noiseMap, p / NOISE_CELLS, level ).r;
		}

		// Fast scalar value noise for low-frequency macro weather modulation
		float hash( vec2 i ) {
			vec3 p = fract( vec3( i.xyx ) * 0.1031 );
			p += dot( p, p.yzx + 33.33 );
			return fract( ( p.x + p.y ) * p.z );
		}

		float vnoise( vec2 p ) {
			vec2 i = floor( p );
			vec2 f = fract( p );
			vec2 u = f * f * ( 3.0 - 2.0 * f );
			return mix(
				mix( hash( i ), hash( i + vec2( 1.0, 0.0 ) ), u.x ),
				mix( hash( i + vec2( 0.0, 1.0 ) ), hash( i + vec2( 1.0, 1.0 ) ), u.x ),
				u.y
			) * 2.0 - 1.0;
		}

		// Advance one rotated FBM octave (3-4-5 Pythagorean rotation avoids grid alignment)
		vec2 nextOctave( vec2 p, float drift ) {
			return vec2( p.x * 0.8 + p.y * 0.6, p.y * 0.8 - p.x * 0.6 ) * 2.08 + drift;
		}

		// 2-octave turret field for directional sun self-shadowing
		float cloudShadow( vec2 uv, float drift, float level ) {
			vec2 p = uv * 600.0;
			float base = 0.58 * noise( p, level );
			p = nextOctave( p, drift );
			base += 0.32 * noise( p, level + OCTAVE_LEVEL );
			return base * 0.72 + 0.5;
		}

		// optical length at zenith for molecules
		const float rayleighZenithLength = 8.4E3;
		const float mieZenithLength = 1.25E3;
		// angular radius of the sun disc in radians
		const float sunAngularRadius = 0.009308389071322325;

		// 3.0 / ( 16.0 * pi )
		const float THREE_OVER_SIXTEENPI = 0.05968310365946075;
		// 1.0 / ( 4.0 * pi )
		const float ONE_OVER_FOURPI = 0.07957747154594767;

		float rayleighPhase( float cosTheta ) {
			return THREE_OVER_SIXTEENPI * ( 1.0 + cosTheta * cosTheta );
		}

		vec3 hgPhase( float cosTheta, vec3 g ) {
			vec3 g2 = g * g;
			vec3 invSqrt = inversesqrt( max( vec3( 1e-4 ), 1.0 - 2.0 * g * cosTheta + g2 ) );
			return ONE_OVER_FOURPI * ( 1.0 - g2 ) * ( invSqrt * invSqrt * invSqrt );
		}

		void main() {

			vec3 direction = normalize( vWorldPosition - cameraPosition );

			// optical length (rational Kasten-Young air mass fit, <0.06% error on [0, 1])
			float cosZenith = max( 0.0, direction.y );
			float inverse = 1.0 / ( cosZenith + 0.02739 / ( 1.0 + cosZenith * ( 18.6 + 26.0 * cosZenith ) ) );
			float sR = rayleighZenithLength * inverse;
			float sM = mieZenithLength * inverse;

			// combined extinction factor
			vec3 Fex = exp( -( vBetaR * sR + vBetaMExt * sM ) );

			// in scattering
			float cosTheta = dot( direction, vSunDirection );
			float horizonMask = smoothstep( -0.15, 0.0, direction.y );

			float rPhase = rayleighPhase( ( cosTheta * horizonMask ) * 0.5 + 0.5 );
			vec3 betaRTheta = vBetaR * rPhase;

			// shorter wavelengths can scatter more strongly forward
			vec3 g = clamp( mieDirectionalG + mieDirectionalGSpread * vec3( -1.0, 0.0, 1.0 ), -0.99, 0.99 );
			vec3 mPhase = hgPhase( cosTheta, g ) * smoothstep( -0.06, 0.0, direction.y );
			vec3 betaMTheta = vBetaM * mPhase;

			vec3 betaScatOverExt = ( betaRTheta + betaMTheta ) / ( vBetaR + vBetaMExt );
			vec3 LinBase = max( vec3( 0.0 ), vSunE * betaScatOverExt * ( 1.0 - Fex ) );
			vec3 Lin = LinBase * sqrt( LinBase );
			float sunHorizon = clamp( 1.0 - vSunDirection.y, 0.0, 1.0 );
			float sunHorizon2 = sunHorizon * sunHorizon;
			Lin *= mix( vec3( 1.0 ), sqrt( max( vec3( 0.0 ), vSunE * betaScatOverExt * Fex ) ), sunHorizon2 * sunHorizon2 * sunHorizon );

			// nightsky
			vec3 L0 = vec3( 0.1 ) * Fex;

			// composition + solar disc with photospheric limb darkening: a linear law per channel
			// ( u ~ 0.54, 0.62, 0.73 ), normalized so the disc keeps its average color
			// small angles: 1 - cos( x ) = x * x / 2
			float sunRadius = sunAngularRadius * sunSize;
			float mu2 = clamp( 1.0 - 2.0 * ( 1.0 - cosTheta ) / ( sunRadius * sunRadius ), 0.0, 1.0 );
			float mu = sqrt( mu2 );
			vec3 sundisc = smoothstep( 0.0, 0.1, mu2 ) * ( vec3( 0.561, 0.479, 0.3568 ) + vec3( 0.6585, 0.7815, 0.9648 ) * mu ) * showSunDisc * smoothstep( -0.002, 0.002, direction.y );
			vec3 sundiscColor = ( 760.0 * sundisc ) * min( vSunE * Fex, 80.0 );

			vec3 skyInscatter = Lin * 0.04 + vec3( 0.0, 0.0003, 0.00075 );
			vec3 texColor = skyInscatter + L0 * 0.04 + sundiscColor;

			// Volumetric Cloud Slab
			if ( direction.y > 0.0 && cloudCoverage > 0.0 ) {

				// Intersect view ray with base and top of a curved planetary cloud slab
				float elevation = mix( 1.0, 0.1, cloudElevation );
				float slabThickness = 0.26 * mix( 0.45, 1.0, smoothstep( 0.02, 0.20, direction.y ) );
				float shellBase = 2.0 / ( sqrt( direction.y * direction.y + 0.015 ) + direction.y );
				float shellTop = 2.0 * ( 1.0 + slabThickness ) / ( sqrt( direction.y * direction.y + 0.015 * ( 1.0 + slabThickness ) ) + direction.y );

				vec2 driftUV = vec2( time * cloudSpeed );
				vec2 uvBase = direction.xz * ( shellBase / elevation ) * cloudScale + driftUV;
				vec2 uvTop = direction.xz * ( shellTop / elevation ) * cloudScale + driftUV + vec2( 0.75, 0.3 ) * cloudScale;

				// mipmap level of the cloud noise, from the footprint of one pixel on the cloud layer:
				// the larger of the tangential and radial rates at which the shell coordinates change with view angle
				float shell = sqrt( direction.y * direction.y + 0.015 );
				float tangentialRate = 0.5 * shellBase;
				float radialRate = direction.y * tangentialRate + ( 1.0 - direction.y * direction.y ) * tangentialRate * tangentialRate * ( 1.0 + direction.y / shell );
				float footprint = pixelAngle * max( dot( direction, cameraDirection ), 0.05 ) * max( tangentialRate, radialRate );
				float noiseLevel = log2( footprint * cloudScale * ( 1200.0 * NOISE_SIZE / NOISE_CELLS ) / elevation + 1e-8 );

				float evolve = time * cloudSpeed * 200.0;
				float covEnv = cloudCoverage * ( 1.0 - cloudCoverage );
				float minThreshold = 1.0 - min( 1.0, cloudCoverage + covEnv * 0.75 );

				// Evaluate 2-octave macro field at slab base first to reject clear sky in 2 noise calls
				vec2 pBase = uvBase * 600.0;
				float macroBase = 0.55 * noise( pBase, noiseLevel );
				pBase = nextOctave( pBase, evolve );
				macroBase = ( macroBase + 0.275 * noise( pBase, noiseLevel + OCTAVE_LEVEL ) ) * 0.72 + 0.5;

				if ( macroBase + 0.34 > minThreshold ) {

					// Subtle large-scale weather modulation for natural cloud banks and storm breaks
					float weather = covEnv > 0.005 ? vnoise( ( uvBase + uvTop ) * 75.0 + vec2( 2.1, 1.3 ) ) : 0.0;
					float localCov = clamp( cloudCoverage + weather * covEnv * 0.65, 0.0, 1.0 );
					float threshold = 1.0 - localCov;

					if ( localCov > 0.005 && macroBase + 0.34 > threshold ) {

						vec2 pTop = uvTop * 600.0;
						float macroTop = 0.55 * noise( pTop, noiseLevel );
						pTop = nextOctave( pTop, evolve );
						macroTop = ( macroTop + 0.275 * noise( pTop, noiseLevel + OCTAVE_LEVEL ) ) * 0.72 + 0.5;

						if ( max( macroBase, macroTop ) + 0.24 > threshold ) {

							// Estimate smooth front-surface hit height to sample turret & billow detail once in 3D
							float baseHit = smoothstep( threshold - 0.12, threshold + 0.18, macroBase );
							float slopeDiff = macroTop - macroBase;
							float hPeak = clamp( 0.5 + 0.45 * slopeDiff / ( abs( slopeDiff ) + 0.12 ), 0.15, 0.82 );
							float hProbe = mix( hPeak, 0.18, baseHit * 0.80 );

							vec2 pHit = nextOctave( mix( pBase, pTop, hProbe ), evolve );
							float n3 = noise( pHit, noiseLevel + 2.0 * OCTAVE_LEVEL );
							pHit = nextOctave( pHit, evolve );
							float n4 = noise( pHit, noiseLevel + 3.0 * OCTAVE_LEVEL );

							// Feathery fractal wisps at fringes, transitioning to cauliflower billows on cumulus bodies
							float detailFade = smoothstep( 0.025, 0.24, direction.y );
							float micro = 0.0;
							float midMax = max( macroBase, macroTop ) + 0.12 * n3 + 0.06 * n4 * detailFade;

							if ( detailFade > 0.01 && midMax + 0.10 > threshold ) {

								pHit = nextOctave( pHit, evolve );
								float n5 = noise( pHit, noiseLevel + 4.0 * OCTAVE_LEVEL );
								vec2 ep = vec2( pHit.x * 0.8 + pHit.y * 0.6, pHit.y * 0.8 - pHit.x * 0.6 ) * 2.15 - evolve * 0.7;
								float n6 = noise( ep, noiseLevel + 4.0 * OCTAVE_LEVEL + 1.1043 ); // ep is scaled by 2.15, log2( 2.15 ) = 1.1043

								float wispy = 0.65 * n5 + 0.35 * n6;
								float billow = ( 0.66 * abs( n5 ) + 0.34 * abs( n6 ) - 0.46 ) * 1.45;
								float bodyMask = smoothstep( threshold - 0.01, threshold + 0.15, midMax );
								micro = mix( wispy * 0.09, billow * 0.16, bodyMask );

							}

							float sculpt = 0.12 * n3 + ( 0.06 * n4 + micro ) * detailFade;
							float fieldBase = clamp( macroBase + sculpt * mix( 0.90, 0.60, clamp( macroBase, 0.0, 1.0 ) ), 0.0, 1.0 );
							float fieldTop = clamp( macroTop + sculpt * mix( 1.20, 0.80, clamp( macroTop, 0.0, 1.0 ) ), 0.0, 1.0 );

							if ( max( fieldBase, fieldTop ) > threshold ) {

								float depthNorm = max( 0.18, 0.88 - threshold * 0.88 );
								float pathStretch = 1.0 / max( direction.y, 0.28 );
								float stepSigma = cloudDensity * ( 22.0 / 4.0 ) * mix( 1.0, pathStretch, 0.55 );

								float vis = 1.0;
								float densitySum = 0.0;
								float accumH = 0.0;
								float accumTower = 0.0;
								float accumField = 0.0;

								// Branchless 4-step slab integration (zero noise, sqrt, or exp inside loop)
								for ( int i = 0; i < 4; i ++ ) {

									float h = ( float( i ) + 0.5 ) * 0.25;
									float colNoise = mix( fieldBase, fieldTop, h );
									float colClamped = clamp( ( colNoise - threshold ) / depthNorm, 0.0, 1.0 );
									float towerHeight = ( 2.25 * colClamped ) / ( 1.0 + 1.25 * colClamped );

									float baseShape = smoothstep( 0.0, 0.13, h );
									float crownCap = smoothstep( 0.0, 0.32, towerHeight - h + 0.07 );
									float localDensity = colClamped * ( 0.45 + 0.75 * baseShape ) * crownCap;

									float x = localDensity * stepSigma;
									float stepTrans = 1.0 / ( 1.0 + x + 0.5 * x * x );
									float w = vis * ( 1.0 - stepTrans );
									accumH += w * h;
									accumTower += w * towerHeight;
									accumField += w * colNoise;
									vis *= stepTrans;
									densitySum += localDensity;

								}

								float horizonFade = smoothstep( 0.0, 0.015 + 0.03 * cloudElevation, direction.y );
								float alpha = ( 1.0 - exp( -densitySum * stepSigma ) ) * horizonFade;

								if ( alpha > 0.001 ) {

									float invW = 1.0 / max( 1.0 - vis, 1e-4 );
									float hEff = accumH * invW;
									float towerEff = accumTower * invW;
									float fieldEff = accumField * invW;

									// Project from 3D scattering point toward the sun for turret & belly self-shadowing
									vec2 uvHit = mix( uvBase, uvTop, hEff );
									float sunDist = mix( 0.95, 0.50, max( 0.0, vSunDirection.y ) ) * ( 1.15 - 0.50 * hEff );
									vec2 sunStep = vSunDirection.xz * ( ( sunDist / elevation ) * cloudScale );
									float sunRaw = cloudShadow( uvHit + sunStep, evolve, noiseLevel );
									float sunColDepth = clamp( ( sunRaw - threshold ) / depthNorm, 0.0, 1.0 );
									float sunTower = ( 2.25 * sunColDepth ) / ( 1.0 + 1.25 * sunColDepth );

									float sunRise = max( 0.0, vSunDirection.y ) * 0.26;
									float shadow3D = max( 0.0, sunTower - ( hEff + sunRise ) );
									float slopeShadow = max( 0.0, sunRaw - fieldEff );
									float overheadDepth = max( 0.0, towerEff - hEff );
									float densityExt = cloudDensity * ( 0.70 + 1.30 * cloudDensity );
									float tau = densityExt * ( shadow3D * 3.8 + slopeShadow * 6.0 + overheadDepth * mix( 0.8, 3.0, max( 0.0, vSunDirection.y ) ) + sunColDepth * 0.8 );

									// Dual-lobe Henyey-Greenstein phase + Beer-powder multiple scattering
									float fwdInv = inversesqrt( 1.5184 - 1.44 * cosTheta );
									float hgFwd = min( 0.4816 * fwdInv * fwdInv * fwdInv, 4.5 );
									float backInv = inversesqrt( 1.0625 + 0.5 * cosTheta );
									float hgBack = 0.9375 * backInv * backInv * backInv;
									float phase = mix( hgBack, hgFwd, 0.6 );

									float optDepth = densitySum * stepSigma;
									float powder = mix( 1.0 - 0.36 * exp( -optDepth * 1.3 ), 1.0, max( 0.0, cosTheta ) );
									// direct sunlight fades exponentially with depth; multiply scattered sunlight
									// fades with the slower two-stream law, which keeps thick clouds gray
									float scatter = exp( -tau ) * phase * powder
										+ 0.48 / ( 1.0 + 0.32 * tau ) * mix( 1.0, min( phase, 1.3 ), 0.28 );

									// Attenuate overhead sky ambient through column above hEff to shade flat cloud bases
									float dayFactor = max( smoothstep( -0.1, 0.02, vSunDirection.y ), 0.03 );
									vec3 sunColor = vSunE * vSunFex * mix( 0.011, 0.028, smoothstep( 0.0, 0.5, vSunDirection.y ) );
									vec3 ambientScat = ( vBetaR * ( THREE_OVER_SIXTEENPI * 1.5 ) + vBetaM * ONE_OVER_FOURPI ) / ( vBetaR + vBetaMExt );
									vec3 ambientBase = max( vec3( 0.0 ), vSunE * ambientScat * ( 1.0 - Fex ) );
									vec3 skyAmbientTop = ambientBase * sqrt( ambientBase ) * 0.04 + vec3( 0.0, 0.0003, 0.00075 );

									float baseAlbedo = mix( 0.42, 0.20, cloudDensity );
									float skyAccess = exp( -overheadDepth * ( 0.65 + 1.65 * cloudDensity ) );
									float heightBounce = baseAlbedo + ( 1.08 - baseAlbedo ) * skyAccess * mix( 0.72, 1.0, hEff );
									vec3 cloudColor = ( skyAmbientTop * heightBounce + sunColor * scatter ) * dayFactor;

									// Composite through sub-cloud airlight while occluding solar disc and nightsky behind clouds
									float airFraction = mix( 0.35, 0.08, cloudElevation );
									float cloudOpticalDepth = dot( vBetaR * sR * airFraction + vBetaMExt * sM * min( 1.0, airFraction * 2.5 ), vec3( 0.2126, 0.7152, 0.0722 ) );
									float cloudTransmittance = exp( -cloudOpticalDepth );
									vec3 aerialCloud = mix( skyInscatter, cloudColor, cloudTransmittance );
									texColor = mix( texColor, aerialCloud, alpha );

								}

							}

						}

					}

				}

			}

			gl_FragColor = vec4( texColor, 1.0 );

			#include <tonemapping_fragment>
			#include <colorspace_fragment>

		}`};var A=new URLSearchParams(location.search),nn=document.getElementById(`c`),j=new x({canvas:nn,antialias:!0,powerPreference:`high-performance`});j.setPixelRatio(Math.min(window.devicePixelRatio||1,2)),j.setSize(window.innerWidth,window.innerHeight,!1),j.outputColorSpace=w,j.toneMapping=4,j.toneMappingExposure=1,j.shadowMap.enabled=!0,j.shadowMap.type=2;var M=new ct;M.fog=new d(0x9fb0be,.0022);var N=new te(62,window.innerWidth/window.innerHeight,.08,700),P=new o;P.add(N),M.add(P);var F=new tn;F.scale.setScalar(1e3),M.add(F);var rn=new lt(j);rn.compileEquirectangularShader();var I=null,L=new ae(0xfff1dc,3.6);L.castShadow=!0,L.shadow.mapSize.set(2048,2048),L.shadow.camera.near=5,L.shadow.camera.far=160,L.shadow.camera.left=-46,L.shadow.camera.right=46,L.shadow.camera.top=46,L.shadow.camera.bottom=-46,L.shadow.bias=-4e-4,L.shadow.normalBias=.035,M.add(L,L.target);var an=new p(0x9bb8d6,3883058,.72);M.add(an);var on=function(e){let t=new Uint8Array(262144),n=Math.tan(.62)*2/256;for(let e=0;e<256;e++){let r=(e+.5-128)*n;for(let i=0;i<256;i++){let a=(i+.5-128)*n,o=-.01+Math.min(.08,Math.max(0,-a)*.28),s=1-.96*c.smoothstep(r,o-.012,o+.012),l=Math.exp(-((a+.02)**2)/.065)*Math.exp(-((r+.04)**2)/.0048),u=Math.exp(-(a**2)/.2)*Math.exp(-((r+.08)**2)/.014),d=Math.min(1,s*(.85*l+.3*u)+0),f=(e*256+i)*4;t[f]=Math.round(255*d),t[f+1]=Math.round(244*d),t[f+2]=Math.round(218*d),t[f+3]=255}}let r=new oe(t,256,256);return r.minFilter=r.magFilter=_,r.needsUpdate=!0,r}(!1),sn=[-.64,.64].map(e=>{let t=new et(0xffe9c8,0,120,.62,.62,1.5);return t.position.set(e-.31,-.55,-1.7),t.target.position.set(e*1.35-.31,-.6,-28),t.map=on,P.add(t,t.target),t}),R=new r(4,26,20,1,!0);R.translate(0,-13,0),R.rotateX(Math.PI/2);var cn=new T({transparent:!0,depthWrite:!1,blending:2,side:2,uniforms:{color:{value:new h(0xffe6c0)},opacity:{value:0}},vertexShader:`varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,fragmentShader:`uniform vec3 color; uniform float opacity; varying vec2 vUv; varying vec3 vN, vV; void main(){ float along=pow(vUv.y, 1.9); float nearF=smoothstep(0.98, 0.78, vUv.y); float edge=pow(abs(dot(vN, vV)), 1.65); gl_FragColor=vec4(color, opacity * along * nearF * edge); }`});[-.64,.64].map(e=>{let t=new s(R,cn);return t.position.set(e-.31,-.58,-1.72),t.rotation.x=-.045,t.frustumCulled=!1,P.add(t),t});var ln=new ue(0xffa452,0,2.8,2);ln.position.set(-.08,.34,-.78),P.add(ln);var un=new ue(0xff8438,0,.55,2.2);un.position.set(0,-.22,-.55),P.add(un);var dn=new g(512,288,{minFilter:_,magFilter:_}),z=new te(62,16/9,.3,180),er=new tt,tr=new oe(new Uint8Array([8,10,14,255]),1,1);tr.needsUpdate=!0;var nr={value:tr},rr={value:0},ir={value:0},ar=new y,B=new re;B.setMeshoptDecoder(ce);function V(e,t=1,n=1,r=!1){let i=ar.load(e);return i.wrapS=i.wrapT=at,i.repeat.set(t,n),i.anisotropy=Math.min(8,j.capabilities.getMaxAnisotropy()),i.colorSpace=r?w:``,i}function or(e,t,n){let r=document.createElement(`canvas`);r.width=e,r.height=t,n(r.getContext(`2d`));let i=new ut(r);return i.colorSpace=w,i.anisotropy=8,i}function sr(e,t){if(t>=0){if(t<4.2)return-.02;let n=+(e>=35&&e<=285),r=(3.8+1.15*Math.sin(e*.032)+.45*Math.cos(e*.085))*n;if(t<5.7)return-.02+r*((t-4.2)/1.5);let i=t-5.7,a=.85*Math.sin(e*.045+t*.09)+.45*Math.cos(e*.11-t*.16);return r+i*.54+a*Math.min(1,i/6)}let n=-t;if(n<4.3)return-.03;let r=n-4.3;return(r<44?-r*.46:-20.24+(r-44)*.36)+(1.1*Math.sin(e*.038-t*.07)+.55*Math.cos(e*.095+t*.13))*Math.min(1,r/7)}var cr=or(256,256,e=>{e.fillStyle=`#f2b81d`,e.fillRect(0,0,256,256),e.save(),e.translate(128,128),e.rotate(Math.PI/4),e.strokeStyle=`#181818`,e.lineWidth=10,e.strokeRect(-108,-108,216,216),e.strokeStyle=`#161616`,e.lineWidth=22,e.lineCap=`round`,e.lineJoin=`round`,e.beginPath(),e.moveTo(-22,62),e.quadraticCurveTo(-24,-4,24,-34),e.stroke(),e.fillStyle=`#161616`,e.beginPath(),e.moveTo(54,-48),e.lineTo(8,-56),e.lineTo(30,-14),e.closePath(),e.fill(),e.restore()}),lr=or(128,320,e=>{e.fillStyle=`#edeae0`,e.fillRect(0,0,128,320),e.strokeStyle=`#d94f14`,e.lineWidth=8,e.strokeRect(4,4,120,312),e.fillStyle=`#1b1c1f`,e.font=`bold 54px sans-serif`,e.textAlign=`center`,e.textBaseline=`middle`,e.fillText(`←`,64,68),e.fillText(`注`,64,162),e.fillText(`意`,64,248)});(async function(){let[e,t,r,i,a,o,l]=await Promise.all([fetch(`./slice/pass_meta.json`).then(e=>e.json()),B.loadAsync(`./slice/PassSlice.glb`),B.loadAsync(`./slice/HeroSugiA.glb`),B.loadAsync(`./slice/HeroSugiB.glb`),B.loadAsync(`./slice/HeroBroadleaf.glb`),b(P,M,j,N),ne(P)]),u=se(P),d=C(P);function p(t,r=0,i=0){let a=Math.max(-5,Math.min(e.length+4.999,t)),o=Math.floor(a+5),s=a+5-o,c=e.samples[o],l=e.samples[o+1]||c,u=c.x+(l.x-c.x)*s,d=c.y+(l.y-c.y)*s,f=c.z+(l.z-c.z)*s,p=c.a+(l.a-c.a)*s,m=c.b+(l.b-c.b)*s,h=Math.cos(p),g=Math.sin(p),ee=Math.abs(r)<=3.6?.028*Math.max(0,1-(r/3.4)**2):0;return{pos:new n(u+r*h,d+i+ee-r*Math.sin(m),f+r*g),yaw:p,bank:m}}let g=V(`./textures/asphalt_diff.jpg`,1,1,!0),_=V(`./textures/asphalt_nor.jpg`,1,1,!1),y=V(`./textures/asphalt_rough.jpg`,1,1,!1),x=V(`./textures/asphalt_ao.jpg`,1,1,!1),S=V(`./textures/concrete_diff.jpg`,2,2,!0),T=V(`./textures/concrete_nor.jpg`,2,2,!1),re=V(`./textures/concrete_rough.jpg`,2,2,!1),ae=V(`./textures/ishi-albedo.webp`,2,2,!0),oe=V(`./textures/ishi-normal.webp`,2,2,!1),ce=V(`./textures/ishi-arm.webp`,2,2,!1),de=V(`./textures/ground_diff.jpg`,2,2,!0),et=V(`./textures/ground_nor.jpg`,2,2,!1),tt=V(`./textures/ground_rough.jpg`,2,2,!1),at=V(`./textures/bark_diff.jpg`,2.5,4.5,!0),lt=V(`./textures/bark_nor.jpg`,2.5,4.5,!1),ut=V(`./textures/bark_rough.jpg`,2.5,4.5,!1),dt=new v({map:g,normalMap:_,normalScale:new m(.85,.85),roughnessMap:y,aoMap:x,aoMapIntensity:.55,roughness:.88,metalness:.02}),E=null;dt.onBeforeCompile=e=>{e.uniforms.uWet=ir,e.uniforms.uReflTex=nr,e.uniforms.uReflActive=rr,e.uniforms.uReflMatrix={value:er},e.vertexShader=`uniform mat4 uReflMatrix;
varying vec2 vRoadUv;
varying vec3 vWorldPos;
varying vec4 vReflClip;
`+e.vertexShader.replace(`#include <worldpos_vertex>`,`#include <worldpos_vertex>
         vRoadUv = uv;
         vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
         vReflClip = uReflMatrix * vec4(vWorldPos, 1.0);`),e.fragmentShader=`uniform float uWet, uReflActive;
uniform sampler2D uReflTex;
varying vec2 vRoadUv;
varying vec3 vWorldPos;
varying vec4 vReflClip;
`+e.fragmentShader.replace(`#include <map_fragment>`,`#include <map_fragment>
           // Dual-scale world-space aggregate sampling eliminates tiling completely!
           vec3 texA = texture2D(map, vWorldPos.xz * 0.24).rgb;
           vec3 texB = texture2D(map, vWorldPos.xz * 0.068 + vec2(0.31, 0.17)).rgb;
           diffuseColor.rgb = mix(texA, texB, 0.38) * 0.72;
           // Organic macro weathering, tire wheel-track wear & dark tar repair patches
           float m1 = sin(vWorldPos.x * 0.19 + vWorldPos.z * 0.13) * 0.5 + 0.5;
           float m2 = sin(vWorldPos.z * 0.047 - vWorldPos.x * 0.09) * 0.5 + 0.5;
           float u = vRoadUv.x;
           float wheelTrack = exp(-pow((abs(u - 0.5) - 0.23) / 0.085, 2.0));
           float patchTar = smoothstep(0.66, 0.73, sin(vWorldPos.z * 0.14 + sin(vWorldPos.x * 0.42)) * cos(vWorldPos.x * 0.17));
           diffuseColor.rgb *= (0.86 + 0.26 * m1) * (1.0 - 0.14 * wheelTrack) * (1.0 - 0.22 * patchTar);
           // Slight warm dirt & pine-needle dust accumulation near road edges
           float edgeDirt = smoothstep(0.08, 0.0, min(u, 1.0 - u));
           diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.14, 0.11), edgeDirt * 0.52);

           // Authentic Mt. Haruna Japanese road markings (double yellow-orange center + crisp white edge lines)
           float wear = 0.72 + 0.28 * sin(vWorldPos.z * 1.9 + sin(vWorldPos.x * 6.0));
           float centerGap = abs(u - 0.5);
           float doubleYellow = (smoothstep(0.011, 0.005, abs(centerGap - 0.016))) * wear;
           float whiteEdge = smoothstep(0.014, 0.006, min(abs(u - 0.055), abs(u - 0.945))) * wear;
           vec3 yPaint = vec3(0.82, 0.52, 0.08);
           vec3 wPaint = vec3(0.76, 0.76, 0.73);
           float isPaint = clamp(doubleYellow + whiteEdge, 0.0, 1.0);
           diffuseColor.rgb = mix(diffuseColor.rgb, yPaint, doubleYellow * 0.88);
           diffuseColor.rgb = mix(diffuseColor.rgb, wPaint, whiteEdge * 0.84);
           // Puddle retention mask (concentrated naturally in slight dips and wheel tracks)
           float puddle = clamp(smoothstep(0.32, 0.74, m1 * 0.65 + m2 * 0.35 + wheelTrack * 0.28), 0.0, 1.0);
           // Wet soaked darkening (wet obsidian asphalt!)
           diffuseColor.rgb *= (1.0 - uWet * (1.0 - isPaint * 0.7) * (0.40 + 0.28 * puddle));
           diffuseColor.rgb += isPaint * vec3(0.08, 0.075, 0.055) * uWet;`).replace(`#include <roughnessmap_fragment>`,`float roughnessFactor = roughness * texture2D(roughnessMap, vWorldPos.xz * 0.24).g;
           roughnessFactor = mix(roughnessFactor, mix(0.36, 0.05, puddle), uWet * (1.0 - isPaint * 0.45));`).replace(`#include <opaque_fragment>`,`vec3 vw = normalize(vViewPosition);
           float ndv = clamp(abs(dot(normal, vw)), 0.0, 1.0);
           float fres = pow(1.0 - ndv, 2.7) * uWet * (0.42 + 0.58 * puddle);
           if (uReflActive > 0.5 && vReflClip.w > 0.05) {
             vec2 ruv = vReflClip.xy / vReflClip.w * 0.5 + 0.5;
             ruv += normal.xy * mix(0.018, 0.005, puddle);
             if (ruv.x > 0.0 && ruv.x < 1.0 && ruv.y > 0.0 && ruv.y < 1.0) {
               vec3 reflCol =
                 texture2D(uReflTex, ruv).rgb * 0.34 +
                 texture2D(uReflTex, clamp(ruv + vec2(0.0, 0.012), 0.0, 1.0)).rgb * 0.20 +
                 texture2D(uReflTex, clamp(ruv - vec2(0.0, 0.012), 0.0, 1.0)).rgb * 0.20 +
                 texture2D(uReflTex, clamp(ruv + vec2(0.0, 0.028), 0.0, 1.0)).rgb * 0.13 +
                 texture2D(uReflTex, clamp(ruv - vec2(0.0, 0.028), 0.0, 1.0)).rgb * 0.13;
               float mask = clamp(fres * (0.72 + 0.55 * puddle) * (1.0 - isPaint * 0.5), 0.0, 0.74);
               outgoingLight = mix(outgoingLight, reflCol * 1.15, mask);
             }
           }
           #include <opaque_fragment>`)};let D=new v({map:S,normalMap:T,normalScale:new m(.75,.75),roughnessMap:re,vertexColors:!0,roughness:.9,metalness:.02});D.onBeforeCompile=e=>{e.vertexShader=`varying vec2 vWallUv;
varying vec3 vWallW;
`+e.vertexShader.replace(`#include <worldpos_vertex>`,`#include <worldpos_vertex>
vWallUv=uv;vWallW=(modelMatrix*vec4(transformed,1.)).xyz;`),e.fragmentShader=`varying vec2 vWallUv;
varying vec3 vWallW;
`+e.fragmentShader.replace(`#include <map_fragment>`,`#include <map_fragment>
       float luma = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
       diffuseColor.rgb = mix(vec3(luma * 0.96, luma * 0.98, luma * 1.0), diffuseColor.rgb, 0.25);
       float panelM = vWallUv.y / 0.18;
       float joint = 1.0 - smoothstep(0.02, 0.055, min(fract(panelM / 5.0), 1.0 - fract(panelM / 5.0)) * 5.0);
       float streak = 0.5 + 0.5 * sin(panelM * 1.35 + sin(panelM * 0.37));
       float toe = 1.0 - smoothstep(0.0, 0.28, vWallUv.x);
       diffuseColor.rgb *= (0.94 + 0.08 * sin(floor(panelM / 5.0) * 11.7)) * (1.0 - joint * 0.52) * (1.0 - toe * (0.24 + 0.18 * streak));
       diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.92, 0.64), toe * 0.55);`)};let O=new v({map:ae,normalMap:oe,normalScale:new m(.85,.85),roughnessMap:ce,aoMap:ce,aoMapIntensity:.72,vertexColors:!0,roughness:.92,metalness:.02});O.onBeforeCompile=e=>{e.fragmentShader=e.fragmentShader.replace(`#include <map_fragment>`,`#include <map_fragment>
       float bl = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
       diffuseColor.rgb = mix(vec3(bl * 0.94, bl * 0.97, bl * 1.0), diffuseColor.rgb, 0.22);`)};let en=new v({map:de,normalMap:et,normalScale:new m(1,1),roughnessMap:tt,roughness:.96,color:8095854});en.onBeforeCompile=e=>{e.vertexShader=`varying vec3 vGw;
`+e.vertexShader.replace(`#include <worldpos_vertex>`,`#include <worldpos_vertex>
vGw=(modelMatrix*vec4(transformed,1.)).xyz;`),e.fragmentShader=`varying vec3 vGw;
`+e.fragmentShader.replace(`#include <map_fragment>`,`vec3 gA = texture2D(map, vGw.xz * 0.16).rgb;
       vec3 gB = texture2D(map, vGw.xz * 0.038 + vec2(0.41, 0.23)).rgb;
       diffuseColor.rgb = mix(gA, gB, 0.42) * diffuseColor.rgb * 1.45;
       float varN = 0.82 + 0.34 * (sin(vGw.x * 0.09) * cos(vGw.z * 0.07) * 0.5 + 0.5);
       diffuseColor.rgb *= varN;`)};let k=new v({map:cr,roughness:.26,metalness:.14,emissive:0xffffff,emissiveMap:cr,emissiveIntensity:.18,side:2}),nn=new v({map:lr,roughness:.42,metalness:.06,side:2}),on=[],R=[],or=[];t.scene.traverse(e=>{if(!(e instanceof s))return;e.receiveShadow=!0;let t=e.name;if(t.includes(`RoadSurface`))e.material=dt,E=e;else if(t.includes(`RetainingWallConcrete`))e.material=D,e.castShadow=!0;else if(t.includes(`RetainingWallBlocks`))e.material=O,e.castShadow=!0;else if(t.includes(`Terrain`)||t.includes(`DistantMountainBasin`))e.material=t.includes(`Distant`)?new v({vertexColors:!0,roughness:.98,metalness:0,color:3885630}):en,e.castShadow=!t.includes(`Distant`);else if(t.includes(`Shoulder`))e.material=new v({map:de,normalMap:et,roughnessMap:tt,color:7761504,roughness:.95});else if(t.includes(`ConcreteUGutter`))e.material=new v({map:S,normalMap:T,roughnessMap:re,color:8027768,roughness:.88});else if(t.includes(`Guardrail`)||t.includes(`StormGrates`)||t.includes(`SignPoles`)){e.castShadow=!0;let n=e.material;n&&(n.roughness=t.includes(`Dark`)?.56:.44,n.metalness=.65)}else if(t.includes(`UtilityPoles`)||t.includes(`PowerCables`))e.castShadow=!0;else if(t.includes(`WarningSignsYellow`))e.material=k,e.castShadow=!0;else if(t.includes(`MirrorPlaques`))e.material=nn;else if(t.includes(`MirrorDishes`))e.material=new v({color:0xe6eef4,roughness:.06,metalness:.98,envMapIntensity:1.5});else if(t.includes(`LampEmissiveWarm`)){let t=new v({color:0xffd088,emissive:0xffaa44,emissiveIntensity:.4});e.material=t,on.push(t)}else if(t.includes(`LampEmissiveCool`)){let t=new v({color:0xe2f0ff,emissive:0xc2e2ff,emissiveIntensity:.4});e.material=t,R.push(t)}else if(t.includes(`Delineators`)){let t=e.material;t&&(t.emissiveIntensity=.25,or.push(t))}}),M.add(t.scene);let ur=Array.from({length:4},()=>{let e=new ue(0xffa44c,0,32,1.8);return M.add(e),{light:e,info:null}}),dr=new v({map:at,normalMap:lt,normalScale:new m(1.65,1.65),roughnessMap:ut,color:0xc2ae9a,roughness:.94,vertexColors:!0}),ei=(e,t=.28)=>{let n=ar.load(e);return n.flipY=!1,n.colorSpace=w,n.anisotropy=4,new v({map:n,alphaTest:t,side:2,vertexColors:!0,roughness:.88,metalness:0})},ti=ei(nt,.24),ni=ei(le,.24),ri=ei(ot,.28);function H(e,t){let n=null;if(e.traverse(e=>{!n&&e instanceof s&&e.name===t&&(n=e.geometry)}),!n)throw Error(`Missing mesh ${t}`);return n}let ii=H(r.scene,`Bark`),ai=H(r.scene,`Foliage`),oi=H(i.scene,`Bark`),si=H(i.scene,`Foliage`),ci=H(a.scene,`Bark`),li=H(a.scene,`Foliage`),U=function(e){let t=200409;return()=>((t=Math.imul(t,1664525)+0x3c6ef35f|0)>>>0)/4294967296}(200409),ui=[],di=[],ea=[],ta=[],na=[],ra=[],W=new f;for(let t=0;t<560;t++){let t=-22+U()*(e.length+44),n=U()<.56,r=n?t>=35&&t<=285?6.6+(3.8+1.15*Math.sin(t*.032))*.24:5.8:6.6,i=(n?1:-1)*(r+U()**1.35*58),{pos:a}=p(t,i,sr(t,i)-.35),o=17+U()*14,s=o*(.76+U()*.3);W.position.copy(a),W.rotation.set((U()-.5)*.04,U()*Math.PI*2,(U()-.5)*.04),W.scale.set(s,o,s),W.updateMatrix();let c=new h().setHSL(.3+(U()-.5)*.04,.28+U()*.14,.24+U()*.12);U()<.52?(ui.push(W.matrix.clone()),di.push(c)):(ea.push(W.matrix.clone()),ta.push(c))}for(let t=0;t<185;t++){let t=-10+U()*(e.length+20),n=U()<.48,r=(n?1:-1)*((n&&t>=35&&t<=285?7.6:n?6:6.8)+U()**1.5*28),{pos:i}=p(t,r,sr(t,r)-.45),a=9.5+U()*7.5,o=a*(.86+U()*.3);W.position.copy(i),W.rotation.set((U()-.5)*.06,U()*Math.PI*2,(U()-.5)*.06),W.scale.set(o,a,o),W.updateMatrix();let s=new h().setHSL(.26+(U()-.5)*.05,.34+U()*.12,.27+U()*.14);na.push(W.matrix.clone()),ra.push(s)}function G(e,t,n,r,i=!0){let a=new ee(e,t,n.length);a.castShadow=i,a.receiveShadow=!0;for(let e=0;e<n.length;e++)a.setMatrixAt(e,n[e]),r&&a.setColorAt(e,r[e]);return a.instanceMatrix.needsUpdate=!0,a.instanceColor&&(a.instanceColor.needsUpdate=!0),M.add(a),a}G(ii,dr,ui,void 0,!0),G(ai,ti,ui,di,!0),G(oi,dr,ea,void 0,!1),G(si,ni,ea,ta,!1),G(ci,dr,na,void 0,!1),G(li,ri,na,ra,!0);let ia=new st(.85,.65,2,2);ia.translate(0,.32,0);let aa=ia.attributes.position;for(let e=0;e<aa.count;e++)aa.setZ(e,-.18*(aa.getY(e)/.65)**2);ia.computeVertexNormals();let oa=ar.load(ie);oa.colorSpace=w;let sa=new v({map:oa,alphaTest:.38,side:2,roughness:.88}),ca=[];for(let t=0;t<280;t++){let t=4+U()*(e.length-8),n=U()<.65?-4.25-U()*2.2:t>=35&&t<=285?5.2+U()*3:4.5+U()*2,{pos:r}=p(t,n,sr(t,n)-.05);W.position.copy(r),W.rotation.set(.18+U()*.25,U()*Math.PI*2,0);let i=.8+U()*.9;W.scale.set(i,i,i),W.updateMatrix(),ca.push(W.matrix.clone())}G(ia,sa,ca,void 0,!1);let la={day:{elev:34,azim:-125,turb:2.8,rayleigh:1.4,sunCol:0xfff2dc,sunInt:3.6,hemiSky:9417946,hemiGround:3028262,hemiInt:.58,fogCol:0xb7c9d8,fogDens:.0018,exp:.86,wet:0,rain:0,night:0},overcast:{elev:28,azim:-110,turb:8.5,rayleigh:.8,sunCol:0xe6edf2,sunInt:1.35,hemiSky:0xaab6be,hemiGround:3685942,hemiInt:1.05,fogCol:0x9aa4aa,fogDens:.0036,exp:.95,wet:.45,rain:0,night:0},sunset:{elev:6.5,azim:-158,turb:5.5,rayleigh:2.8,sunCol:0xffa65a,sunInt:2.9,hemiSky:8022653,hemiGround:2959396,hemiInt:.62,fogCol:0xc99c7c,fogDens:.0028,exp:.96,wet:.08,rain:0,night:.25},night:{elev:-10,azim:-130,turb:3,rayleigh:.4,sunCol:7046312,sunInt:.16,hemiSky:1450546,hemiGround:658703,hemiInt:.34,fogCol:593430,fogDens:.0052,exp:1.04,wet:0,rain:0,night:1},rain:{elev:-12,azim:-130,turb:3.5,rayleigh:.4,sunCol:6058640,sunInt:.14,hemiSky:1581614,hemiGround:790032,hemiInt:.38,fogCol:725272,fogDens:.0085,exp:1.08,wet:1,rain:.92,night:1}},K=A.get(`preset`)||`day`;K in la||(K=`day`);let q=Math.max(0,Math.min(4,Number(A.get(`cam`)||0)||0)),J=new it;J.s=Number(A.get(`s`)||58)||58,J.x=-1.62;function ua(e){K=e;let t=la[e],r=F.material.uniforms;r.turbidity.value=t.turb,r.rayleigh.value=t.rayleigh,r.mieCoefficient.value=t.night>.5?.003:.004,r.mieDirectionalG.value=.82;let i=c.degToRad(90-t.elev),a=c.degToRad(t.azim),o=new n().setFromSphericalCoords(1,i,a);r.sunPosition.value.copy(o),L.color.setHex(t.sunCol),L.intensity=t.sunInt,an.color.setHex(t.hemiSky),an.groundColor.setHex(t.hemiGround),an.intensity=t.hemiInt,M.fog.color.setHex(t.fogCol),M.fog.density=t.fogDens,j.toneMappingExposure=t.exp,ir.value=t.wet,rr.value=+(t.wet>.1),I&&I.dispose();let s=new ct,l=new tn;l.scale.setScalar(100),Object.keys(F.material.uniforms).forEach(e=>{l.material.uniforms[e].value=F.material.uniforms[e].value}),s.add(l),I=rn.fromScene(s,.04),M.environment=I.texture,M.environmentIntensity=t.night>.5?.22:.42;for(let e of on)e.emissiveIntensity=.15+t.night*4.5;for(let e of R)e.emissiveIntensity=.15+t.night*4.2;for(let e of or)e.emissiveIntensity=.08+t.night*1.1;k.emissiveIntensity=.06+t.night*.42;for(let e of sn)e.intensity=t.night*680;cn.uniforms.opacity.value=t.night>.5?t.rain>.2?.095:.032:0,un.intensity=t.night*.12,document.querySelectorAll(`#presets button`).forEach(t=>t.classList.toggle(`active`,t.dataset.p===e))}function Y(e){q=e,document.querySelectorAll(`#cams button`).forEach(t=>t.classList.toggle(`active`,Number(t.dataset.c)===e))}document.querySelectorAll(`#presets button`).forEach(e=>{e.onclick=()=>ua(e.dataset.p)}),document.querySelectorAll(`#cams button`).forEach(e=>{e.onclick=()=>Y(Number(e.dataset.c))});let X=new Set;window.addEventListener(`keydown`,e=>{if(X.add(e.code),e.code===`Digit1`&&Y(0),e.code===`Digit2`&&Y(1),e.code===`Digit3`&&Y(2),e.code===`Digit4`&&Y(3),e.code===`Digit5`&&Y(4),e.code===`KeyH`&&document.getElementById(`hud`).classList.toggle(`hidden`),e.code!==`KeyW`&&e.code!==`Space`&&e.code===`KeyP`){let e=[`day`,`overcast`,`sunset`,`night`,`rain`];ua(e[(e.indexOf(K)+1)%e.length])}}),window.addEventListener(`keyup`,e=>X.delete(e.code)),window.addEventListener(`resize`,()=>{N.aspect=window.innerWidth/window.innerHeight,N.updateProjectionMatrix(),j.setSize(window.innerWidth,window.innerHeight,!1)}),ua(K),Y(q),A.get(`hud`)===`0`&&document.getElementById(`hud`).classList.add(`hidden`);let da=performance.now(),eo=0,to=0,no=performance.now(),ro=0,Z=new n,Q=new n,io=new rt,ao=new n,$=new te(48,N.aspect,.1,700);function oo(t){requestAnimationFrame(oo);let r=Math.min(.05,(t-da)/1e3);da=t;let i=+(X.has(`KeyW`)||X.has(`ArrowUp`)),a=+(X.has(`KeyS`)||X.has(`ArrowDown`)),s=+(X.has(`KeyD`)||X.has(`ArrowRight`))-(X.has(`KeyA`)||X.has(`ArrowLeft`)),f=X.has(`Space`);for(eo+=r;eo>=1/120;){eo-=1/120;let t=p(J.s),n=p(J.s+1);J.step(1/120,i,a,s,f,la[K].wet,n.yaw-t.yaw,n.pos.y-t.pos.y),J.s>e.length-18&&(J.s=24),J.s<8&&(J.s=8)}let m=la[K],h=p(J.s,J.x+.31,1.19);P.position.copy(h.pos),P.rotation.set(J.pitch*.45,-h.yaw-J.yaw,h.bank*.5+J.roll*.4,`YXZ`);let g=c.degToRad(90-m.elev),ee=c.degToRad(m.azim),_=new n().setFromSphericalCoords(1,g,ee);L.position.copy(P.position).addScaledVector(_,75),L.target.position.copy(P.position);let v=e.lamps.map(e=>({l:e,d:Math.abs(e.s-J.s)})).sort((e,t)=>e.d-t.d).slice(0,4),y=0,b=0xffa048,x=new n;for(let e=0;e<4;e++){let t=ur[e],n=v[e];!n||m.night<.1?t.light.intensity=0:(t.light.position.set(n.l.x,n.l.y-.15,n.l.z),t.light.color.setHex(n.l.mercury?0xcce2ff:0xff9f44),t.light.intensity=m.night*145,e===0&&(x.set(n.l.x,n.l.y,n.l.z),y=Math.max(0,1-n.d/18),b=n.l.mercury?0xcce2ff:0xff9f44))}ln.color.setHex(b),ln.intensity=m.night*(.06+y*.34);let S=N;if(q===0)P.visible=!0,N.position.set(0,-.025,.055),N.rotation.set(-.18,0,0,`YXZ`);else{if(P.visible=!1,$.fov=q===2?42:q===4?46:48,$.aspect=N.aspect,$.updateProjectionMatrix(),q===1){let e=p(J.s+1.8,J.x,1.02),t=p(J.s+26,J.x*.4,1.2);$.position.copy(e.pos),$.lookAt(t.pos)}else if(q===2){let e=p(54,-2.5,1.55),t=p(108,1.2,2.2);$.position.copy(e.pos),$.lookAt(t.pos)}else if(q===3){let e=p(140,-1.2,1.55),t=p(196,1.8,3.2);$.position.copy(e.pos),$.lookAt(t.pos)}else{let e=p(42,-1.6,.92),t=p(92,-.4,1.15);$.position.copy(e.pos),$.lookAt(t.pos)}S=$}let C=m.night>.5;o(Math.abs(J.v)*3.6,J.rpm,J.displayedGear,J.steer,C,!1,C?`23:47`:`12:30`,`FM 78.0`,`AFTER RAIN`,J.fuel,J.temp,1,!1,!1,0,q===0,J.engine?J.boost*.72:0),l(J.steer,q===0,J.shiftTime,f,i,a,r);let w=u(r,+(m.rain>.1));if(d(r,m.rain,Math.abs(J.v)*3.6,J.steer,C,y,b,1,w,!1,x),m.wet>.1&&E&&ro++%2==0){let e=p(J.s,0,0).pos.y;S.getWorldPosition(z.position),z.position.y=e*2-z.position.y,S.getWorldQuaternion(io),Z.set(0,0,-1).applyQuaternion(io),Z.y=-Z.y,Q.set(0,1,0).applyQuaternion(io),Q.y=-Q.y,z.fov=S.fov,z.aspect=S.aspect,z.up.copy(Q),z.lookAt(ao.copy(z.position).add(Z)),z.updateProjectionMatrix(),z.updateMatrixWorld(!0),er.multiplyMatrices(z.projectionMatrix,z.matrixWorldInverse);let t=j.getRenderTarget(),n=j.shadowMap.autoUpdate;j.shadowMap.autoUpdate=!1,E.visible=!1,rr.value=0,nr.value=tr,j.setRenderTarget(dn),j.clear(),j.render(M,z),E.visible=!0,rr.value=1,nr.value=dn.texture,j.shadowMap.autoUpdate=n,j.setRenderTarget(t)}if(j.render(M,S),document.getElementById(`spd`).textContent=String(Math.round(Math.abs(J.v)*3.6)),document.getElementById(`gear`).textContent=J.displayedGear<0?`N`:J.displayedGear===0?`R`:String(J.displayedGear),to++,t-no>500){let n=Math.round(to*1e3/(t-no));document.getElementById(`fps`).textContent=`${n} FPS`,document.getElementById(`meta`).textContent=`${Math.round(J.s)}m / ${e.length}m · ${j.info.render.calls} draws`,to=0,no=t}}document.body.dataset.ready=`1`,requestAnimationFrame(oo)})().catch(e=>console.error(`Slice init failed:`,e));