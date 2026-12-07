require('dotenv').config();
const express = require('express');
const session = require('express-session');
const passport = require('passport');
const DiscordStrategy = require('passport-discord').Strategy;

const app = express();
app.set('view engine', 'ejs');

app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false
}));

app.use(passport.initialize());
app.use(passport.session());

passport.serializeUser((user, done) => done(null, user));
passport.deserializeUser((obj, done) => done(null, obj));

const scopes = ['identify', 'guilds', 'guilds.members.read'];

passport.use(new DiscordStrategy({
    clientID: process.env.CLIENT_ID,
    clientSecret: process.env.CLIENT_SECRET,
    callbackURL: process.env.CALLBACK_URL,
    scope: scopes
}, async (accessToken, refreshToken, profile, done) => {
    try {
        const response = await fetch(`https://discord.com/api/v10/users/@me/guilds/${process.env.GUILD_ID}/member`, {
            headers: { Authorization: `Bearer ${accessToken}` }
        });

        let isAdmin = false;
        let isMember = false;

        if (response.ok) {
            const memberData = await response.json();
            isMember = true;
            isAdmin = memberData.roles.includes(process.env.ADMIN_ROLE_ID);
        }

        profile.isMember = isMember;
        profile.isAdmin = isAdmin;

        return done(null, profile);
    } catch (err) {
        return done(err, null);
    }
}));

function checkAuth(req, res, next) {
    if (req.isAuthenticated()) return next();
    res.redirect('/');
}

function checkAdmin(req, res, next) {
    if (req.isAuthenticated() && req.user.isAdmin) return next();
    res.status(403).send('Access Denied: Admins Only.');
}

app.get('/', (req, res) => {
    res.render('index', { user: req.user });
});

app.get('/auth/discord', passport.authenticate('discord'));

app.get('/auth/discord/callback',
    passport.authenticate('discord', { failureRedirect: '/' }),
    (req, res) => res.redirect('/dashboard')
);

app.get('/dashboard', checkAuth, (req, res) => {
    res.render('dashboard', { user: req.user });
});

app.get('/admin', checkAdmin, (req, res) => {
    res.send(`<h1>Admin Control Panel</h1><p>Welcome, ${req.user.username}. You have full system access.</p>`);
});

app.get('/logout', (req, res, next) => {
    req.logout((err) => {
        if (err) return next(err);
        res.redirect('/');
    });
});

app.listen(3000, () => console.log('Portal running at http://localhost:3000'));