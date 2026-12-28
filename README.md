# openrmf-web
The web UI for the openRMF tool. Documentation is here: https://github.com/Cingulara/openrmf-docs

The application uses [Tabler](https://tabler.io/) (Bootstrap 5), with some
legacy Pike Admin layout styles. Tabler 1.8.6 and the DataTables 1.13.11
Bootstrap 5 integration are served locally from `wwwroot/assets`.
Loading progress uses persistent, non-blocking Toastr notifications; other
notifications show a five-second countdown bar. Confirmation dialogs continue
to use SweetAlert.

The application source is `wwwroot/js/openrmfoss.js`. After testing changes,
regenerate `wwwroot/js/openrmfoss.min.js` using the existing manual minification
process before building the Docker images: both Dockerfiles deploy the
minified file as `openrmfoss.js`. The minified file must be regenerated for the
Bootstrap 5 UI to work because the application no longer loads BlockUI.

Run the notification tests with `node --test tests/ui-notifications.test.js`.

## Building the Help
`bundle exec jekyll build` you run from the ./help/ directory to build a _site subdirectory. This _site subdirectory is put into the /help/ area of the NGINX container for the OpenRMF Web UI. 

I always remove the ./help/_site/ subdirectory with `rm -fr ./site` before I regenerate the static HTML help files.