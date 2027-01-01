---
layout: default
title: Step 2 - Uploading
nav_order: 100
---

# Uploading Checklists and Templates

The Upload page is available to users with the Administrator or Editor role assigned. There are three things you can do from this page.  

1. You can upload a CKL or CKLB checklist file made from the STIG Viewer v2 or v3. The process of making a CKL/CKLB is outlined in Tutela's [blog post here](https://medium.com/@dgould_43957/how-to-use-disa-stig-viewer-tool-907358d17cea). 
2. You also can upload a SCAP (DoD or Nessus SCAP) scan result in XCCDF XML format. 
3. Or you can upload a CKL file as a User Template for others to start from and create their checklist for the appropriate system technology. 

> Note: The Nessus Patch Management scan results file `*.nessus` is uploaded when you add or edit a System Package, not via the Upload page. 

## Process of Uploading SCAP results (XCCDF format .xml) or CKL or CKLB file in OpenRMF<sup>&reg;</sup> OSS
* [DISA SCAP Scan Information](https://public.cyber.mil/stigs/scap/)
* [Tennable's Nessus SCAP Scan Information](https://community.tenable.com/s/article/How-to-create-a-SCAP-scan)

![OpenRMF OSS Upload of SCAP Scan Results](./assets/scap-process.png)

## Upload Checklists or SCAP XCCDF files

To upload CKL or CKLB checklists or XCCDF SCAP XML results, go to the Upload page and choose a System Package. Drag files into the checklist upload area or click it to choose files. You can add up to 15 files with a combined size of at most 30 MiB, and remove files before uploading.

If your system is not listed, click the "Add a new System Package" link and type in the System Package name. Then attach your files and click the Upload and Save button. 

The progress bar tracks the transfer; the final result appears after the server processes the files. If some checklists fail or an upload cannot be confirmed, the selected files remain in the list. Review the results before retrying to avoid uploading successful files again. Successfully processed checklists are saved into the database, and a separate event scores them by status and category.

If you upload an XCCDF XML SCAP scan result file (DISA or Nessus SCAP), that file is matched to internal System Package Templates from DISA's known good publicly available checklists. That checklist is filled in with `pass` or `fail` items from the SCAP scan accordingly. Any vulnerability item not found within the scan is kept as Not Reviewed. This new checklist file is then saved into the database and the scoring process kicks off for it. 

> Note: _You can use a single or combined CKL or CKLB checklist file now_. The STIG Viewers allow more than one checklist per file and we can pull those all out. However, this makes your Cybersecurity personnel's job harder to do. And it makes the issues harder to track. This tool turns those into one checklist per CKL or CKLB file if that is what you are uploading. And it will save you time from having to separate the checklists later when asked to do so by those very same Cybersecurity personnel!

![OpenRMF OSS Upload of Checklists](./assets/upload-checklist-xccdf.png)

When you upload a new SCAP .xml result or checklist to a system package, it compares the hostname, checklist type, "is web or database" as well as site and instance for the web or database to note uniqueness of a checklist. 

If this is an update of an existing one, it will overwrite the checklist record and update the score and report databases accordingly. If this is a new checklist, it will create a record and then generate its score and reporting data accordingly.

Be mindful of the uniqueness of the checklist rules:
* system pacakge
* hostname
* checklist type
* is web or database
* web or database site
* web or database instance

## Uploading Templates

![OpenRMF OSS Upload of Templates](./assets/upload-template.png)

You can upload a checklist file as a Template to start from within the system as well. You can use Templates in OpenRMF<sup>&reg;</sup> OSS for a starting point for your checklists. A great example would be you have an infrastructure package and a platform-as-a-service package that your application(s) run on. That infrastructure and PaaS have known good checklists as a baseline that application owners use as a starting point and adjust the remaining vulnerability items accordingly.  IT personnel would download this template and then fill out remaining items based on their software or system.

To upload a template, enter a title and description in the Template Upload section. Drag a CKL file into the upload area or click it to choose a file, then click Upload and Save. You can upload one template at a time, up to 5 MiB. The progress bar tracks the transfer, and the final result appears after server processing.

## Uploading Nessus / ACAS Scans

![OpenRMF OSS Upload of Nessus / ACAS Scans](./assets/upload-nessus-scan-file.png)

Once you have a System Package record, you can click the Edit button for the system to upload a `*.nessus` file for your scan output. OpenRMF<sup>&reg;</sup> OSS will save your file (a single file for the OSS version) and generate export listing for the whole system or by host into MS Excel files. You also can run reports on the Nessus file based on your system in the Reports area. 

The Dashboard will also show the total number of Critical, High, Medium, and Low items once your have uploaded a `.nessus` file as well. Remember, OpenRMF<sup>&reg;</sup> OSS stores a single file. So upload the most up-to-date file that has all your servers in the listing. 