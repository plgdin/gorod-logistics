$ErrorActionPreference = 'Stop'
$root = (Resolve-Path 'Gorod_Logistics_Complete_Workflow_Video').Path
$work = Join-Path $root 'rendered'
New-Item -ItemType Directory -Force $work | Out-Null

$clips = @(
  @('source/recording.mp4','STAGE 0 - PUBLIC CBW PORTAL','Gorod Logistics | GL-BWH-SOP-01 | Start of workflow'),
  @('source/recording_2.mp4','STAGE 0 - ENQUIRY & PORTAL ENTRY','Customer enquiry and bonded-warehouse service entry'),
  @('source/recording_3.mp4','STAGE 1 - AUTHENTICATION','Role-based sign-in for the customer portal'),
  @('source/recording_4.mp4','STAGE 1 - AUTHENTICATION','Portal access and role selection'),
  @('source/recording_5.mp4','STAGE 1 - CUSTOMER DASHBOARD','Customer consignments and storage workflow'),
  @('source/recording_6.mp4','STAGE 1 - CARGO STORAGE REQUEST','Create BOE-linked cargo storage request'),
  @('source/recording_7.mp4','STAGE 1 - SHIPMENT DETAILS','Enter BOE, bond, cargo, package and weight details'),
  @('source/recording_8.mp4','STAGE 1 - JOB CREATED','Consignment/job reference appears in the portal'),
  @('source/recording_9.mp4','STAGE 2 - OPERATIONS DESK','Security/Operations receipt workflow and job queue'),
  @('source/recording_10.mp4','STAGE 2 - INWARD WEIGHMENT','Record inward weight, vehicle, OTL and receipt evidence'),
  @('source/recording_11.mp4','STAGE 2 - CARGO INSPECTION','Cargo inspection and front-view evidence'),
  @('source/recording_12.mp4','STAGE 2 - RECEIPT RECORD','Receipt workflow record and operational status'),
  @('_tmp_uat_evidence/stage3/recording_12-ops.mp4','STAGE 3A - BIN & BARCODE','Ops assigns storage bay and barcode'),
  @('_tmp_uat_evidence/stage3/recording_13-admin.mp4','STAGE 3B - GRA & DISCREPANCY','Admin issues GRA with discrepancy rule'),
  @('_tmp_uat_evidence/stage3/recording_12b-ops-handling.mp4','STAGE 3C - HANDLING / VAS','Record Section 64 and government sampling activities'),
  @('_tmp_uat_evidence/stage3/recording_14-keeper.mp4','STAGE 3D - KEEPER APPROVAL','Warehouse Keeper approves handling activities'),
  @('_tmp_uat_evidence/stage4/recording_15-admin.mp4','STAGE 4A/B - REMOVAL REQUEST','Validate statutory route and submit home-consumption removal'),
  @('_tmp_uat_evidence/stage4/recording_16-ops.mp4','STAGE 4C - OPS REMOVAL VIEW','Ops sees the delivery-clearance track'),
  @('_tmp_uat_evidence/stage4/recording_17-accounts.mp4','STAGE 4D - ACCOUNTS REMOVAL VIEW','Accounts sees the NDC track'),
  @('_tmp_uat_evidence/stage5/recording_18b-ops-weigh.mp4','STAGE 5A - DELIVERY WEIGHMENT','Ops verifies delivery zone, photos, weight and expenses'),
  @('_tmp_uat_evidence/stage5/recording_19-accounts-ndc.mp4','STAGE 5B - EXPENSES & NDC','Accounts verifies expenses and issues No-Due Certificate'),
  @('_tmp_uat_evidence/stage5/recording_22-admin-step5-verify.mp4','STAGE 5C - DUAL CLEARANCE','Admin confirms both dispatch tracks are complete'),
  @('_tmp_uat_evidence/stage6/recording_23-security-pre.mp4','STAGE 6A - SECURITY LOCK','Security cannot gate out before Outpass'),
  @('_tmp_uat_evidence/stage6/recording_24-admin-outpass.mp4','STAGE 6B - ISSUE OUTPASS','Admin issues Gate Pass after required clearances'),
  @('_tmp_uat_evidence/stage6/recording_25-security-gateout.mp4','STAGE 6C - SECURITY GATE-OUT','Security verifies vehicle, driver and signatures; removal closes'),
  @('_tmp_uat_evidence/stage7/raw-admin.webm','FINAL AUDIT - ADMIN','Closed consignment has no further removal or Outpass action'),
  @('_tmp_uat_evidence/stage7/raw-ops.webm','FINAL AUDIT - OPERATIONS','Closed workflow is read-only for Operations'),
  @('_tmp_uat_evidence/stage7/raw-security.webm','FINAL AUDIT - SECURITY','Gate-cleared status remains closed for Security')
)

$concat = Join-Path $work 'concat.txt'
$manifest = @('# Gorod Logistics Complete Workflow Video','','Order and captions used:')
Remove-Item $concat -Force -ErrorAction SilentlyContinue

function Invoke-FFmpeg([string[]]$FfmpegArgs) {
  $oldPreference = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  & ffmpeg @FfmpegArgs 2>&1 | Out-Null
  $exitCode = $LASTEXITCODE
  $ErrorActionPreference = $oldPreference
  if ($exitCode -ne 0) { throw "ffmpeg failed: $($FfmpegArgs -join ' ')" }
}

$i = 0
foreach ($clip in $clips) {
  $i++
  $input = if ($clip[0].StartsWith('_tmp')) {
    Join-Path (Get-Location) $clip[0]
  } else {
    Join-Path $root $clip[0]
  }
  if (!(Test-Path $input)) { throw "Missing input: $input" }
  $title = Join-Path $work "title_$i.txt"
  $subtitle = Join-Path $work "subtitle_$i.txt"
  Set-Content $title $clip[1] -Encoding ascii
  Set-Content $subtitle $clip[2] -Encoding ascii
  $output = Join-Path $work ("clip_{0:D2}.mp4" -f $i)
  $titleText = $clip[1].Replace('\','\\').Replace(':','\:').Replace("'","\'")
  $subtitleText = $clip[2].Replace('\','\\').Replace(':','\:').Replace("'","\'")
  $vf = "scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2:color=black,drawbox=x=0:y=0:w=1280:h=78:color=0x171717@0.94:t=fill,drawtext=text='$titleText':fontcolor=white:fontsize=27:x=28:y=14,drawtext=text='$subtitleText':fontcolor=0xF0C7C7:fontsize=16:x=28:y=48"
  Push-Location $work
  Invoke-FFmpeg @('-y','-i',$input,'-vf',$vf,'-r','30','-an','-c:v','libx264','-preset','veryfast','-crf','22','-pix_fmt','yuv420p','-movflags','+faststart',$output)
  Pop-Location
  Add-Content $concat ("file '{0}'" -f $output.Replace("'","'\''"))
  $manifest += "$i. $($clip[1]) -> $($clip[0])"
}

$intro = Join-Path $work 'intro.mp4'
$introFilter = "drawtext=text='GOROD LOGISTICS':fontcolor=0xD9A3A3:fontsize=34:x=(w-text_w)/2:y=250,drawtext=text='GL-BWH-SOP-01 COMPLETE WORKFLOW UAT':fontcolor=white:fontsize=42:x=(w-text_w)/2:y=315,drawtext=text='Stage 0 through Gate-Out Closure':fontcolor=0xD9D9D9:fontsize=22:x=(w-text_w)/2:y=390"
Invoke-FFmpeg @('-y','-f','lavfi','-i','color=c=0x111111:s=1280x720:r=30','-t','5','-vf',$introFilter,'-c:v','libx264','-pix_fmt','yuv420p',$intro)

$all = Join-Path $work 'all.txt'
@("file '$($intro.Replace("'","'\''"))'") + (Get-Content $concat) | Set-Content $all
$final = Join-Path $root 'Gorod_Logistics_GL-BWH-SOP-01_Complete_Workflow_UAT.mp4'
Invoke-FFmpeg @('-y','-f','concat','-safe','0','-i',$all,'-c','copy','-movflags','+faststart',$final)
$manifest | Set-Content (Join-Path $root 'workflow_manifest.txt') -Encoding utf8
$duration = ffprobe -v error -show_entries format=duration -of csv=p=0 $final
Write-Output "FINAL=$final"
Write-Output "DURATION_SECONDS=$duration"
Write-Output "CLIPS=$($clips.Count)"
