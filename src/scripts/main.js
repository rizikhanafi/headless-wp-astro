/**
 * Theme motion: one shared Lenis instance, GSAP hero crossfade, and the
 * minimalist navbar (desktop links + animated mobile menu).
 * No bundler, no npm — the libraries are loaded as globals from assets/vendor.
 */
( function () {
	'use strict';

	var reduceMotion = window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches;
	var hasGsap = typeof window.gsap !== 'undefined';
	var gsap = window.gsap;
	var lenis = null;

	// Shared ease for scroll-to animations: steady in the middle, soft at both ends.
	var smoothEase = function ( t ) {
		return t < 0.5 ? 4 * t * t * t : 1 - Math.pow( -2 * t + 2, 3 ) / 2;
	};

	/* ----------------------------------------------------------------------
	   Smooth scroll — a single Lenis instance shared by the whole theme.
	   ---------------------------------------------------------------------- */
	if ( typeof window.Lenis === 'function' && ! reduceMotion ) {
		lenis = new window.Lenis( {
			duration: 1.15,
			smoothWheel: true,
			wheelMultiplier: 1,
			touchMultiplier: 1.2
		} );

		// Exposed so other theme scripts never spin up a second instance.
		window.MPLenis = lenis;

		if ( typeof window.ScrollTrigger !== 'undefined' ) {
			lenis.on( 'scroll', window.ScrollTrigger.update );
		}

		if ( hasGsap ) {
			gsap.ticker.add( function ( time ) {
				lenis.raf( time * 1000 );
			} );
			gsap.ticker.lagSmoothing( 0 );
		} else {
			var raf = function ( time ) {
				lenis.raf( time );
				window.requestAnimationFrame( raf );
			};
			window.requestAnimationFrame( raf );
		}
	}

	/* ----------------------------------------------------------------------
	   Navbar
	   ---------------------------------------------------------------------- */
	var navbar = document.querySelector( '.js-navbar' );
	var burger = document.querySelector( '.js-burger' );
	var mobileMenu = document.querySelector( '.js-mobile-menu' );
	var navLinks = Array.prototype.slice.call( document.querySelectorAll( '.js-nav-item a, .js-mobile-item a' ) );
	var mobileItems = Array.prototype.slice.call( document.querySelectorAll( '.js-mobile-item' ) );
	var mobileFoot = document.querySelector( '.js-mobile-foot' );
	var menuOpen = false;
	var menuAnimating = false;

	// Active state follows the current page.
	var path = window.location.pathname.replace( /\/+$/, '' ) || '/';
	navLinks.forEach( function ( link ) {
		var href = link.getAttribute( 'href' ).replace( /\/+$/, '' ) || '/';
		link.classList.toggle( 'is-active', href === path );
	} );

	function animateMenu( open, done ) {
		var lines = burger.querySelectorAll( '.mp-burger__line' );

		gsap.to( lines[ 0 ], {
			y: open ? 6.5 : 0,
			rotation: open ? 45 : 0,
			duration: 0.5,
			ease: 'power3.inOut',
			overwrite: true
		} );
		gsap.to( lines[ 1 ], {
			y: open ? -6.5 : 0,
			rotation: open ? -45 : 0,
			duration: 0.5,
			ease: 'power3.inOut',
			overwrite: true
		} );

		if ( open ) {
			gsap.set( mobileMenu, { visibility: 'visible' } );
			gsap.timeline( {
				onComplete: function () {
					if ( done ) {
						done();
					}
				}
			} )
				.fromTo(
					mobileMenu,
					{ clipPath: 'inset(0% 0% 100% 0%)' },
					{ clipPath: 'inset(0% 0% 0% 0%)', duration: 0.85, ease: 'power3.inOut' }
				)
				.fromTo(
					mobileItems,
					{ y: 36, autoAlpha: 0 },
					{ y: 0, autoAlpha: 1, duration: 0.6, stagger: 0.08, ease: 'power3.out' },
					'-=0.45'
				)
				.fromTo(
					mobileFoot,
					{ autoAlpha: 0 },
					{ autoAlpha: 1, duration: 0.45 },
					'-=0.35'
				);
		} else {
			gsap.timeline( {
				onComplete: function () {
					gsap.set( mobileMenu, { visibility: 'hidden' } );
					if ( done ) {
						done();
					}
				}
			} )
				.to( mobileItems, { y: -18, autoAlpha: 0, duration: 0.3, stagger: 0.04, ease: 'power2.inOut' } )
				.to( mobileMenu, { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.65, ease: 'power3.inOut' }, '-=0.1' );
		}
	}

	function setMenu( open ) {
		if ( ! burger || ! mobileMenu || open === menuOpen || menuAnimating ) {
			return;
		}

		menuOpen = open;
		menuAnimating = true;
		if ( navbar ) {
			navbar.classList.remove( 'is-hidden' );
		}
		burger.classList.toggle( 'is-open', open );
		burger.setAttribute( 'aria-expanded', String( open ) );
		burger.setAttribute( 'aria-label', open ? 'Close menu' : 'Open menu' );

		if ( open ) {
			mobileMenu.classList.add( 'is-open' );
			mobileMenu.setAttribute( 'aria-hidden', 'false' );
			document.documentElement.classList.add( 'mp-menu-open' );
			if ( lenis ) {
				lenis.stop();
			}
		}
		// On close the classes stay until the GSAP timeline finishes — removing
		// them early lets the CSS visibility/clip rules hide the menu instantly.

		var finished = false;
		function finish() {
			if ( finished ) {
				return;
			}
			finished = true;
			if ( ! open ) {
				mobileMenu.classList.remove( 'is-open' );
				mobileMenu.setAttribute( 'aria-hidden', 'true' );
				document.documentElement.classList.remove( 'mp-menu-open' );
			}
			menuAnimating = false;
			if ( ! open && lenis ) {
				lenis.start();
			}
		}

		if ( hasGsap && ! reduceMotion ) {
			animateMenu( open, finish );
			window.setTimeout( finish, open ? 1400 : 1000 );
		} else {
			finish();
		}
	}

	if ( burger ) {
		burger.addEventListener( 'click', function () {
			setMenu( ! menuOpen );
		} );
	}

	// Close when a menu link is chosen (navigation then proceeds normally).
	mobileItems.forEach( function ( item ) {
		var link = item.querySelector( 'a' );
		if ( link ) {
			link.addEventListener( 'click', function () {
				if ( menuOpen ) {
					setMenu( false );
				}
			} );
		}
	} );

	document.addEventListener( 'keydown', function ( event ) {
		if ( event.key === 'Escape' && menuOpen ) {
			setMenu( false );
			if ( burger ) {
				burger.focus();
			}
		}
	} );

	// Keep the menu closed if the viewport grows back to desktop.
	var desktopQuery = window.matchMedia( '(min-width: 861px)' );
	var onDesktopChange = function ( event ) {
		if ( event.matches && menuOpen ) {
			setMenu( false );
		}
	};
	desktopQuery.addEventListener( 'change', onDesktopChange );

	// Subtle background once scrolled, and slide away while scrolling down.
	var lastY = window.scrollY || window.pageYOffset;

	function onScroll() {
		if ( ! navbar ) {
			return;
		}

		var y = window.scrollY || window.pageYOffset;
		navbar.classList.toggle( 'is-scrolled', y > 40 );

		if ( ! menuOpen && ! menuAnimating ) {
			if ( y > 120 && y > lastY + 4 ) {
				navbar.classList.add( 'is-hidden' );
			} else if ( y < lastY - 4 ) {
				navbar.classList.remove( 'is-hidden' );
			}
		}

		lastY = y;
	}
	window.addEventListener( 'scroll', onScroll, { passive: true } );
	onScroll();

	// Brand and in-page anchors use Lenis instead of an instant jump.
	document.addEventListener( 'click', function ( event ) {
		var anchor = event.target.closest( 'a[href^="#"]' );
		if ( ! anchor ) {
			return;
		}

		// Placeholder links (view-more, footer socials) must not trigger the
		// browser's native "#" jump either.
		if ( anchor.hasAttribute( 'data-no-scroll' ) ) {
			event.preventDefault();
			return;
		}

		var hash = anchor.getAttribute( 'href' );

		if ( hash === '#' ) {
			event.preventDefault();

			if ( hasGsap && ! reduceMotion ) {
				var arrow = document.querySelector( '.mp-footer__arrow' );
				if ( arrow ) {
					gsap.fromTo(
						arrow,
						{ y: 0, opacity: 1 },
						{ y: -10, opacity: 0, duration: 0.35, ease: 'power2.inOut', yoyo: true, repeat: 1, overwrite: true }
					);
				}
			}

			if ( lenis ) {
				lenis.scrollTo( 0, { duration: 1.5, easing: smoothEase } );
			} else {
				window.scrollTo( { top: 0, behavior: reduceMotion ? 'auto' : 'smooth' } );
			}
			return;
		}

		var target = document.querySelector( hash );
		if ( ! target ) {
			return;
		}

		event.preventDefault();
		if ( lenis ) {
			lenis.scrollTo( target, { offset: -80, duration: 1.2, easing: smoothEase } );
		} else {
			target.scrollIntoView( { behavior: reduceMotion ? 'auto' : 'smooth' } );
		}
	} );

	/* ----------------------------------------------------------------------
	   Portfolio archive — in-page category filtering with GSAP + Lenis.
	   ---------------------------------------------------------------------- */
	var filterBar = document.querySelector( '.js-archive-filter' );
	if ( filterBar ) {
		var grid = document.querySelector( '.mp-archive__grid' );
		var posts = Array.prototype.slice.call( document.querySelectorAll( '.mp-archive__grid > .wp-block-post' ) );
		var filterButtons = Array.prototype.slice.call( filterBar.querySelectorAll( '.wp-block-button' ) );

		posts.forEach( function ( post ) {
			var match = post.className.match( /project_type-([a-z0-9-]+)/ );
			post.setAttribute( 'data-category', match ? match[1] : '' );
		} );

		function applyFilter( value ) {
			posts.forEach( function ( post ) {
				var show = value === 'all' || post.classList.contains( 'project_type-' + value );
				post.style.display = show ? '' : 'none';
			} );
			if ( lenis ) {
				lenis.resize();
			}
		}

		filterButtons.forEach( function ( button ) {
			button.addEventListener( 'click', function ( event ) {
				event.preventDefault();
				if ( button.classList.contains( 'is-active' ) ) {
					return;
				}

				filterButtons.forEach( function ( b ) {
					b.classList.toggle( 'is-active', b === button );
				} );

				var match = button.className.match( /filter-([a-z0-9-]+)/ );
				var value = match ? match[1] : 'all';

				if ( hasGsap && ! reduceMotion && posts.length ) {
					gsap.to( posts, {
						autoAlpha: 0,
						y: 16,
						duration: 0.3,
						stagger: 0.02,
						ease: 'power2.in',
						overwrite: true,
						onComplete: function () {
							applyFilter( value );
							var visible = posts.filter( function ( post ) {
								return post.style.display !== 'none';
							} );
							// No cards match this filter — animating an empty set makes
							// GSAP warn "target not found".
							if ( ! visible.length ) {
								return;
							}
							gsap.fromTo(
								visible,
								{ autoAlpha: 0, y: 20 },
								{
									autoAlpha: 1,
									y: 0,
									duration: 0.55,
									stagger: 0.06,
									ease: 'power3.out',
									overwrite: true,
									onComplete: function () {
										if ( lenis ) {
											lenis.resize();
										}
									}
								}
							);
						}
					} );
				} else {
					applyFilter( value );
				}

				if ( grid && lenis ) {
					lenis.scrollTo( grid, { offset: -120, duration: 1, easing: smoothEase } );
				}
			} );
		} );

		function applyHashFilter() {
			var hash = ( window.location.hash || '' ).replace( /^#/, '' ).toLowerCase();
			if ( ! hash ) {
				return;
			}
			var target = null;
			filterButtons.forEach( function ( button ) {
				var match = button.className.match( /filter-([a-z0-9-]+)/ );
				if ( match && match[ 1 ] === hash ) {
					target = button;
				}
			} );
			if ( ! target ) {
				return;
			}
			filterButtons.forEach( function ( button ) {
				button.classList.toggle( 'is-active', button === target );
			} );
			applyFilter( hash );
		}

		applyHashFilter();
		window.addEventListener( 'hashchange', applyHashFilter );
	}

	/* ----------------------------------------------------------------------
	   Contact form — the action stays "#", so keep it a prototype: no jump,
	   just a small confirmation.
	   ---------------------------------------------------------------------- */
	var contactForm = document.querySelector( '.js-contact-form' );
	if ( contactForm ) {
		contactForm.addEventListener( 'submit', function ( event ) {
			event.preventDefault();
			var status = contactForm.querySelector( '.js-contact-status' );
			var button = contactForm.querySelector( '.mp-contact__submit' );
			if ( status ) {
				status.textContent = 'Thanks — we will be in touch.';
			}
			contactForm.reset();
			if ( button ) {
				button.disabled = true;
				window.setTimeout( function () { button.disabled = false; }, 1200 );
			}
		} );
	}

	/* Keep the fixed navbar legible while a full-width cover sits behind it. */
	var aboutHero = document.querySelector( '.mp-about-hero' );
	if ( aboutHero ) {
		var updateAboutNav = function () {
			document.documentElement.classList.toggle(
				'mp-media-active',
				aboutHero.getBoundingClientRect().bottom > 90
			);
		};
		window.addEventListener( 'scroll', updateAboutNav, { passive: true } );
		updateAboutNav();
	}

	/* ----------------------------------------------------------------------
	   Blog index — animated heading, card reveals, soft pagination.
	   ---------------------------------------------------------------------- */
	var splitHeading = document.querySelector( '.js-split-heading' );
	if ( splitHeading && hasGsap && ! reduceMotion ) {
		var words = splitHeading.textContent.trim().split( /\s+/ );
		splitHeading.innerHTML = words.map( function ( word ) {
			return '<span class="mp-blog__word">' + word + '</span>';
		} ).join( ' ' );
		gsap.fromTo(
			splitHeading.querySelectorAll( '.mp-blog__word' ),
			{ yPercent: 110, autoAlpha: 0 },
			{ yPercent: 0, autoAlpha: 1, duration: 0.9, stagger: 0.07, ease: 'power4.out', delay: 0.15 }
		);
	}

	var blogCards = document.querySelectorAll( '.js-blog-card' );
	if ( blogCards.length && hasGsap && ! reduceMotion && typeof window.ScrollTrigger !== 'undefined' ) {
		Array.prototype.forEach.call( blogCards, function ( card ) {
			gsap.from( card, {
				y: 36,
				autoAlpha: 0,
				duration: 0.8,
				ease: 'power3.out',
				scrollTrigger: { trigger: card, start: 'top 90%', once: true }
			} );
		} );
	}

	var pagination = document.querySelector( '.mp-blog__pagination' );
	if ( pagination && hasGsap && ! reduceMotion ) {
		pagination.addEventListener( 'click', function ( event ) {
			var link = event.target.closest( 'a' );
			if ( ! link || ! pagination.contains( link ) ) {
				return;
			}
			event.preventDefault();
			var list = document.querySelector( '.mp-blog__list' );
			gsap.to( list || pagination, {
				autoAlpha: 0,
				y: 16,
				duration: 0.35,
				ease: 'power2.in',
				onComplete: function () {
					if ( lenis ) {
						lenis.scrollTo( 0, { immediate: true, force: true } );
					}
					window.location.href = link.href;
				}
			} );
		} );
	}

	/* ----------------------------------------------------------------------
	   Hero: GSAP image crossfade on nav hover.
	   ---------------------------------------------------------------------- */
	var header = document.querySelector( '.js-header' );
	if ( ! header ) {
		return;
	}

	var layers = Array.prototype.slice.call( document.querySelectorAll( '.js-media-layer' ) );
	// The hook lives on the List Item block, not on the <a>, so Gutenberg can
	// freely edit the label and URL without stripping the animation class.
	var heroItems = Array.prototype.slice.call( document.querySelectorAll( '.js-nav-link' ) );
	var heroLinks = heroItems
		.map( function ( item ) {
			return item.querySelector( 'a' );
		} )
		.filter( Boolean );
	// Layers are core Image blocks — their sources are editable in Gutenberg.

	function setActive( index, instant ) {
		layers.forEach( function ( layer, i ) {
			var on = i === index;
			layer.classList.toggle( 'is-active', on );

			if ( hasGsap ) {
				gsap.to( layer, {
					autoAlpha: on ? 1 : 0,
					scale: on ? 1 : 1.04,
					duration: instant || reduceMotion ? 0 : 0.9,
					ease: 'power2.out',
					overwrite: true
				} );
			} else {
				layer.style.opacity = on ? '1' : '0';
				layer.style.visibility = on ? 'visible' : 'hidden';
			}
		} );

		heroLinks.forEach( function ( link, i ) {
			link.classList.toggle( 'is-active', i === index );
		} );

		header.classList.toggle( 'has-media', index >= 0 );
		// Mirror the hero's media state to the document so the fixed navbar can
		// flip its text to white while the dark image/scrim is showing.
		document.documentElement.classList.toggle( 'mp-media-active', index >= 0 );
	}

	// Hover swaps the background on pointer devices. On touch devices the first
	// tap reveals the image and the second tap follows the link.
	var canHover = window.matchMedia( '(hover: hover) and (pointer: fine)' ).matches;
	var primedIndex = -1;

	heroLinks.forEach( function ( link, index ) {
		if ( canHover ) {
			link.addEventListener( 'mouseenter', function () {
				setActive( index );
			} );
			link.addEventListener( 'focus', function () {
				setActive( index );
			} );
		}

		link.addEventListener( 'click', function ( event ) {
			if ( ! canHover && primedIndex !== index ) {
				event.preventDefault();
				primedIndex = index;
				setActive( index );
				link.classList.add( 'is-primed' );
			}
		} );
	} );

	if ( canHover ) {
		header.addEventListener( 'mouseleave', function () {
			setActive( -1 );
		} );
	}

	setActive( -1, true );

	/* ----------------------------------------------------------------------
	   Entrance reveals (skipped for reduced motion / no GSAP).
	   ---------------------------------------------------------------------- */
	if ( reduceMotion || ! hasGsap ) {
		return;
	}

	var navItems = Array.prototype.slice.call( document.querySelectorAll( '.js-nav-item' ) );
	var brand = document.querySelector( '.mp-brand' );
	if ( heroLinks.length || navItems.length || brand ) {
		var intro = gsap.timeline( { defaults: { ease: 'power3.out' } } );
		if ( heroLinks.length ) {
			intro.fromTo( heroLinks, { autoAlpha: 0, y: 28 }, { autoAlpha: 1, y: 0, duration: 0.9, stagger: 0.09 }, 0.1 );
		}
		if ( navItems.length ) {
			intro.fromTo( navItems, { autoAlpha: 0, y: -12 }, { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.06 }, 0.15 );
		}
		if ( brand ) {
			intro.fromTo( brand, { autoAlpha: 0, y: -12 }, { autoAlpha: 1, y: 0, duration: 0.7 }, 0.1 );
		}
	}

	// Gentle reveal for heading sections as they enter the viewport.
	if ( typeof window.ScrollTrigger !== 'undefined' ) {
		gsap.utils.toArray( '.js-reveal' ).forEach( function ( element ) {
			gsap.from( element, {
				y: 40,
				autoAlpha: 0,
				duration: 0.9,
				ease: 'power3.out',
				scrollTrigger: {
					trigger: element,
					start: 'top 88%',
					once: true
				}
			} );
		} );
	}
} )();
