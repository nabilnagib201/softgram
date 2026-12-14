// harness: simulate Vercel req/res for the API handlers
const path = require('path');

function call(handler, method, query, body, headers) {
  return new Promise((resolve) => {
    const res = {
      code: 200,
      headers: {},
      setHeader(k, v) { this.headers[k] = v; },
      status(c) { this.code = c; return this; },
      json(obj) { resolve({ code: this.code, body: obj }); return this; },
      end() { resolve({ code: this.code, body: null }); return this; }
    };
    Promise.resolve(handler({ method, query: query || {}, body: body || {}, headers: headers || {} }, res))
      .catch((err) => resolve({ code: 500, body: { error: 'throw: ' + err.message } }));
  });
}

(async () => {
  const social = require('/workspace/softgram/api/social.js');
  const posts = require('/workspace/softgram/api/posts.js');
  const auth = require('/workspace/softgram/api/auth.js');
  const log = (label, r) => console.log(label, r.code, JSON.stringify(r.body).slice(0, 300));

  log('login admin', await call(auth, 'POST', { action: 'login' }, { username: 'admin', password: '123' }));
  log('login nabil', await call(auth, 'POST', { action: 'login' }, { username: 'nabil', password: '123' }));

  log('bootstrap nabil', await call(social, 'GET', { action: 'bootstrap', user: 'nabil' }));
  log('edit profile', await call(social, 'POST', { action: 'profile' }, { current: 'nabil', displayName: 'نبيل', bio: 'بكتب كود' }));
  log('follow admin', await call(social, 'POST', { action: 'follow' }, { current: 'nabil', target: 'admin' }));
  log('bootstrap nabil 2', await call(social, 'GET', { action: 'bootstrap', user: 'nabil' }));
  log('bootstrap admin (notif)', await call(social, 'GET', { action: 'bootstrap', user: 'admin' }));

  // admin likes nabil's post_3 and comments
  log('like post_3', await call(posts, 'POST', { action: 'like', postId: 'post_3' }, { currentUser: 'admin' }));
  log('comment post_3', await call(posts, 'POST', { action: 'comment', postId: 'post_3' }, { currentUser: 'admin', text: 'جامد يا عم' }));
  log('bootstrap nabil 3', await call(social, 'GET', { action: 'bootstrap', user: 'nabil' }));

  log('save post_1', await call(social, 'POST', { action: 'save' }, { current: 'nabil', postId: 'post_1' }));
  log('save post_1 again', await call(social, 'POST', { action: 'save' }, { current: 'nabil', postId: 'post_1' }));
  log('story', await call(social, 'POST', { action: 'story' }, { current: 'nabil', src: 'data:image/jpeg;base64,AAAA' }));
  log('stories', await call(social, 'GET', { action: 'stories' }));
  log('users q', await call(social, 'GET', { action: 'users', q: 'na', current: 'admin' }));
  log('profile info', await call(social, 'GET', { action: 'profile', user: 'nabil', current: 'admin' }));
  log('followers', await call(social, 'GET', { action: 'followers', user: 'admin', current: 'nabil' }));
  log('get one post', await call(posts, 'GET', { id: 'post_3' }));
  log('get missing post', await call(posts, 'GET', { id: 'nope' }));
  log('read notifs', await call(social, 'POST', { action: 'read' }, { current: 'nabil' }));
  log('bootstrap nabil 4', await call(social, 'GET', { action: 'bootstrap', user: 'nabil' }));
  log('unfollow admin', await call(social, 'POST', { action: 'unfollow' }, { current: 'nabil', target: 'admin' }));
  log('follow self', await call(social, 'POST', { action: 'follow' }, { current: 'nabil', target: 'nabil' }));
  log('create post', await call(posts, 'POST', {}, { user: 'nabil', caption: 'منشور تجربة' }));
  log('posts list count', await call(posts, 'GET', {}, null));
})();
